import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeftRight,
  BarChart3,
  BookOpen,
  Clock,
  CloudSun,
  Crosshair,
  Eye,
  EyeOff,
  FastForward,
  Library,
  Lock,
  Music,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  canDiscardCards,
  canPassTurn,
  canSwapTeamPositions,
  discardCards,
  getAllFighterIds,
  getAllowedShulkVisionTypes,
  getDefaultAllyTargetId,
  getDefaultNegativeTargetId,
  getDefaultTargetId,
  getEffectiveSpeedOpponent,
  getEnemySide,
  getLivingTeamFighters,
  getNegativeFighter,
  getOrderedTeamFighterIds,
  getSpeedRatioLabel,
  getTargetableEnemyCombatants,
  getTargetableNegativeEnemyCombatants,
  getTargetableTeamFighters,
  getTeamFighterIds,
  getTeamLivingSummons,
  hasLivingSummons,
  hasTeamFreeSwap,
  isAllySupportCardDef,
  isAnastasiaFrontMode,
  isCardBlockedByPyramid,
  isCardPyramidSealed,
  isCombatantSelectableAsEnemyTarget,
  isEnemyTargetingCardDef,
  isFighterAlive,
  isFighterTargetable,
  isKagetsukiMoonlessBlocked,
  isNegativeBattlefieldInteractionRound,
  isNegativeCombatantSelectable,
  passTurn,
  pickAiAilanImprisonTarget,
  pickAiAllyTarget,
  pickAiCard,
  pickAiDiscardUids,
  pickAiLuoluoweiGuess,
  pickAiNitonaBurialCount,
  pickAiShulkVision,
  pickAiTarget,
  playCard,
  selectTeamAllyTarget,
  selectTeamTarget,
  shouldAiPassTurn,
  shouldAiSwapPositions,
  submitAilanImprison,
  submitShulkVision,
  swapTeamPositions,
} from '../engine/combatEngine';
import type { ConnectionStatus, OnlineBattleEvent } from '../hooks/useOnlineRoom';
import {
  BattleState,
  CapacitorChoice,
  CardInstance,
  CharacterId,
  CombatAudioEvent,
  CombatantId,
  FighterId,
  FighterStance,
  FloatingEffect,
  LuoGuessDefId,
  PlayerSide,
  PlayerState,
  ShulkVisionType,
} from '../types/game';
import {
  CELESA_SUMMON_META,
  CHARACTER_LIST,
  DAI_CAPACITOR_COMBOS,
} from '../data/characters';
import {
  getEffectiveAkatsukiEdgeDeck,
  getEffectiveAnastasiaChaosDeck,
  getEffectiveCharacterDefinition,
  getEffectiveEndaratHellDeck,
  getEffectiveLuoluoweiGuessDefs,
  isCharacterSelectableInDifficulty,
} from '../data/difficultyRules';
import type { MatchMode, RoomPublicState } from '../types/multiplayer';
import {
  clearQueuedCombatAudio,
  dispatchCombatAudioEvents,
  getAudioSettingsSnapshot,
  getBgmMuted,
  getSoundMuted,
  playAkatsukiEdgeChargeSound,
  playAkatsukiEdgeConvergeSound,
  playAkatsukiShinitenDomainSound,
  playBuffSound,
  playCardSound,
  playCelesaCannonChargeSound,
  playCelesaFlameConvergeSound,
  playColdMoonJudgmentSound,
  playGongSound,
  playHaileyGoldenBeamSound,
  playHaileyGoldenChargeSound,
  playIneStarlightChargeSound,
  playIneStarlightStrikeSound,
  playLiSpiralChargeSound,
  playLushadelaPrayerConvergeSound,
  playLushadelaPrayerLinkSound,
  playNitonaPyramidBuildSound,
  playNitonaPyramidDisperseSound,
  playParrySound,
  playSlashSound,
  playSotetsuEarthshakerSound,
  playSotetsuStormChargeSound,
  playLuoluoweiHaloAuraSound,
  playLuoluoweiInspirationSound,
  playAuthorJoyBurstSound,
  playAuthorJoyConvergeSound,
  playDaioshukeElectricChargeSound,
  playDaioshukeElectricConvergeSound,
  playKagetsukiHellGateCloudSound,
  playKagetsukiHellGateBloodBurstSound,
  playManasLushLifeChargeSound,
  playManasLifeWindSweepSound,
  playCalawayGallopChargeSound,
  playCalawayLuckySparklesSound,
  playEndaratGhostFireChargeSound,
  playEndaratGhostFireSweepSound,
  playAilanGhostGatherSound,
  playAilanWhiteLightLinkSound,
  playVaChaosDarkConvergeSound,
  playVaChaosRadiantChargeSound,
  playVaOrderDarkChargeSound,
  playVaOrderWhiteConvergeSound,
  playYuyuchenInfiniteChargeSound,
  playYuyuchenInfiniteConvergeSound,
  setBgmMuted,
  setBgmTheme,
  setCinematicAudioOverride,
  setSoundMuted,
  subscribeAudioSettings,
} from '../utils/sound';
import {
  isBlazingSun,
  isEternalNight,
  isFullMoon,
  isRainClimate,
  isStormClimate,
} from '../utils/climate';
import { preloadActionPortraits } from '../data/actionPortraits';
import { AchievementToast } from './AchievementUI';
import { AudioSettingsControl } from './AudioSettingsControl';
import {
  type AchievementDefinition,
  recordMatchResult,
  recordMatchStart,
  recordUltimateCast,
} from '../utils/achievements';
import { ActionCutInOverlay, ActiveCutIn } from './ActionCutInOverlay';
import {
  ActiveAkatsukiEdge,
  AkatsukiCinematicVariant,
  AkatsukiEdgeOverlay,
  preloadAkatsukiEdgeAssets,
} from './AkatsukiEdgeOverlay';
import {
  ActiveKagetsukiHellGate,
  KagetsukiHellGateOverlay,
  preloadKagetsukiHellGateAssets,
} from './KagetsukiHellGateOverlay';
import {
  ActiveManasBreeze,
  ManasBreezeOverlay,
  preloadManasBreezeAssets,
} from './ManasBreezeOverlay';
import {
  ActiveCalawayLuckyShot,
  CalawayLuckyShotOverlay,
  preloadCalawayLuckyShotAssets,
} from './CalawayLuckyShotOverlay';
import {
  ActiveEndaratFall,
  EndaratFallOverlay,
  preloadEndaratFallAssets,
} from './EndaratFallOverlay';
import {
  ActiveLiUltimate,
  LiUltimateOverlay,
  preloadLiUltimateAssets,
} from './LiUltimateOverlay';
import {
  ActiveYuyuchenInfinite,
  YuyuchenInfiniteOverlay,
  preloadYuyuchenUltimateAssets,
} from './YuyuchenInfiniteOverlay';
import {
  ActiveVaChaosTransform,
  VaChaosTransformOverlay,
  preloadVaChaosTransformAssets,
} from './VaChaosTransformOverlay';
import {
  ActiveVaOrderReturn,
  VaOrderReturnOverlay,
  preloadVaOrderReturnAssets,
} from './VaOrderReturnOverlay';
import {
  ActiveHaileyBeamStrike,
  ActiveHaileyUltimate,
  HaileyBeamStrikeOverlay,
  HaileyWhiteShadowOverlay,
  preloadHaileyUltimateAssets,
} from './HaileyWhiteShadowOverlay';
import {
  ActiveColdMoonOverlay,
  ColdMoonFieldOverlay,
  ColdMoonOutcome,
} from './ColdMoonFieldOverlay';
import {
  ActiveLushadelaMoonLink,
  ActiveLushadelaPrayer,
  LushadelaMoonLinkOverlay,
  LushadelaPrayerOverlay,
  preloadLushadelaPrayerAssets,
} from './LushadelaPrayerOverlay';
import {
  ActiveAilanDaylily,
  ActiveAilanWhiteLink,
  AilanDaylilyOverlay,
  AilanWhiteLightLinkOverlay,
  preloadAilanDaylilyAssets,
} from './AilanDaylilyOverlay';
import {
  ActiveCelesaBeacon,
  CelesaBeaconOverlay,
  preloadCelesaBeaconAssets,
} from './CelesaBeaconOverlay';
import {
  ActiveIneStarbreaker,
  ActiveIneStarlightStrike,
  IneStarbreakerOverlay,
  IneStarlightStrikeOverlay,
  preloadIneStarbreakerAssets,
} from './IneStarbreakerOverlay';
import {
  ActiveNitonaPyramidStage,
  ActiveNitonaShenfeng,
  NitonaPyramidStageOverlay,
  NitonaShenfengOverlay,
  preloadNitonaShenfengAssets,
} from './NitonaShenfengOverlay';
import {
  ActiveSotetsuMountain,
  SotetsuMountainOverlay,
  preloadSotetsuMountainAssets,
} from './SotetsuMountainOverlay';
import {
  ActiveLuoluoweiDelusion,
  LuoluoweiDelusionOverlay,
  preloadLuoluoweiDelusionAssets,
} from './LuoluoweiDelusionOverlay';
import {
  ActiveAuthorRockingHorse,
  AuthorRockingHorseOverlay,
  preloadAuthorRockingHorseAssets,
} from './AuthorRockingHorseOverlay';
import {
  ActiveDaioshukeFlood,
  DaioshukeFloodOverlay,
  preloadDaioshukeFloodAssets,
} from './DaioshukeFloodOverlay';
import { WaterCurtainOverlay } from './WaterCurtainOverlay';
import {
  classifyLogEntry,
  getCategoryTextClass,
  getLogTokenClass,
  tokenizeCombatLogMessage,
} from '../utils/logClassifier';
import {
  CardDescriptionMode,
  CardView,
  getConciseCardSummary,
  stripNumericDescriptions,
} from './CardView';
import { FighterActionAnim, FighterCombatVfx, FighterStageCard } from './FighterStageCard';
import { SceneClimateBackdrop } from './SceneClimateBackdrop';
import { StageThemeCanvasLayer } from './StageThemeCanvasLayer';
import { ClimateHudBar } from './ClimateHudBar';
import { ClimateCompendiumContent } from './ClimateCompendiumModal';
import {
  BattleEntryTransition,
  type BattleEntryFighterPreview,
} from './BattleEntryTransition';
import { getClimateHeadline } from '../utils/climate';
import { analyzeBattleSummary } from '../utils/battleSummaryAnalyzer';
import { BattleSummaryCanvas } from './BattleSummaryCanvas';
import { VictorySpotlightOverlay } from './VictorySpotlightOverlay';

export interface OnlineArenaContext {
  yourSide: PlayerSide;
  room: RoomPublicState;
  connectionStatus: ConnectionStatus;
  latencyMs: number | null;
  errorMsg: string | null;
  noticeMsg: string | null;
  lastBattleEvent: OnlineBattleEvent | null;
  onSelectTarget: (targetId: CombatantId, battlefield?: 'main' | 'negative') => void;
  onSelectAllyTarget: (targetId: FighterId) => void;
  onSwapPositions: (fighterId: FighterId) => void;
  onPassTurn: (fighterId: CombatantId) => void;
  onPlayCard: (
    fighterId: CombatantId,
    cardUid: string,
    targetId?: CombatantId,
    guessedDefId?: LuoGuessDefId,
    burialSealCount?: number,
    capacitorChoice?: CapacitorChoice,
    targetBattlefield?: 'main' | 'negative'
  ) => void;
  onDiscardCard: (fighterId: CombatantId, cardUids: string | string[]) => void;
  onSubmitShulkVision: (
    fighterId: FighterId,
    targetId: FighterId,
    visionType: ShulkVisionType
  ) => void;
  onSubmitAilanImprison: (fighterId: FighterId, targetId: FighterId) => void;
  onVoteRematch: () => void;
  onBackToSelect: () => void;
  onForceReconnect: () => void;
  onClearError: () => void;
}

export interface AdventureBattleContext {
  stageIndex: number;
  totalStages: number;
  stageId?: string;
  stageName: string;
  climateRulesText: string[];
  retriesRemaining?: number;
  onFinishStageBattle: (winner: PlayerSide | 'DRAW', rounds: number) => void;
  onAbortAdventure: (rounds: number) => void;
}

interface BattleArenaProps {
  initialBattle: BattleState;
  matchMode: MatchMode;
  onRematch: () => void;
  onBackToSelect: () => void;
  bgmMuted?: boolean;
  soundMuted?: boolean;
  onToggleBgm?: () => void;
  onToggleSound?: () => void;
  onlineCtx?: OnlineArenaContext;
  adventureCtx?: AdventureBattleContext;
}

const ZERO_HIT_STATE = { active: false, isParry: false };

const ZERO_COMBAT_VFX: FighterCombatVfx = {
  damageSeq: 0,
  healSeq: 0,
  speedUpSeq: 0,
  speedDownSeq: 0,
  massiveDealSeq: 0,
  debuffSeq: 0,
  parrySeq: 0,
};

const EMPTY_HITS: Record<string, { active: boolean; isParry: boolean }> = {
  left_0: { ...ZERO_HIT_STATE },
  left_1: { ...ZERO_HIT_STATE },
  right_0: { ...ZERO_HIT_STATE },
  right_1: { ...ZERO_HIT_STATE },
};

const EMPTY_COMBAT_VFX: Record<string, FighterCombatVfx> = {
  left_0: { ...ZERO_COMBAT_VFX },
  left_1: { ...ZERO_COMBAT_VFX },
  right_0: { ...ZERO_COMBAT_VFX },
  right_1: { ...ZERO_COMBAT_VFX },
};

function getCombatant(state: BattleState, id: CombatantId | string): PlayerState | undefined {
  return id.startsWith('summon_')
    ? state.summons?.[id]
    : state.fighters[id as FighterId];
}

const FLOATING_FX_DURATION_MS = 1750;
const COMBAT_VFX_DURATION_MS = 1650;
const EMOTION_BURST_DURATION_MS = 2150;
const TURN_ACTION_LIMIT_SECONDS = 15;
const ADVENTURE_SPEED_STORAGE_KEY = 'bladering_adventure_battle_speed';
const ADVENTURE_SKIP_ULTIMATES_STORAGE_KEY = 'bladering_adventure_skip_ultimates';

type PendingCinematicResolution =
  | {
      mode: 'local';
      fighterId: CombatantId;
      cardUid: string;
      targetId: CombatantId;
      playedCard: CardInstance;
      weigoBefore: number;
    }
  | {
      mode: 'online';
      nextState: BattleState;
      fighterId: CombatantId;
      targetId: CombatantId;
      playedCard: CardInstance;
      weigoBefore: number;
      effects: FloatingEffect[];
      soundHint: 'slash' | 'heavySlash' | 'parry' | 'buff' | 'ko';
      audioEvents?: CombatAudioEvent[];
    };

export const BattleArena: React.FC<BattleArenaProps> = ({
  initialBattle,
  matchMode,
  onRematch,
  onBackToSelect,
  bgmMuted: bgmMutedProp,
  soundMuted: soundMutedProp,
  onToggleBgm: onToggleBgmProp,
  onToggleSound: onToggleSoundProp,
  onlineCtx,
  adventureCtx,
}) => {
  const isOnline = matchMode === 'ONLINE' && Boolean(onlineCtx);
  const rightMode = matchMode === 'AI' ? 'AI' : 'HUMAN';

  const [battle, setBattle] = useState<BattleState>(initialBattle);
  const [floatingEffects, setFloatingEffects] = useState<FloatingEffect[]>([]);
  const [fighterCombatVfx, setFighterCombatVfx] =
    useState<Record<string, FighterCombatVfx>>(EMPTY_COMBAT_VFX);
  const [hitFighters, setHitFighters] =
    useState<Record<string, { active: boolean; isParry: boolean }>>(EMPTY_HITS);
  const [actionAnim, setActionAnim] = useState<{
    fighterId: CombatantId;
    type: FighterActionAnim;
    cardDefId?: string;
  } | null>(null);
  const [sideCutIns, setSideCutIns] = useState<{
    left: ActiveCutIn | null;
    right: ActiveCutIn | null;
  }>({ left: null, right: null });
  const [liUltimateCharge, setLiUltimateCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [liUltimate, setLiUltimate] = useState<ActiveLiUltimate | null>(null);
  const [waterCurtainSeq, setWaterCurtainSeq] = useState<number>(0);
  const [isLiWaterCurtainActive, setIsLiWaterCurtainActive] = useState<boolean>(false);
  const [akatsukiEdgeCharge, setAkatsukiEdgeCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
    variant: AkatsukiCinematicVariant;
  } | null>(null);
  const [akatsukiEdgeOverlay, setAkatsukiEdgeOverlay] = useState<ActiveAkatsukiEdge | null>(null);
  const [yuyuchenInfiniteCharge, setYuyuchenInfiniteCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
  } | null>(null);
  const [yuyuchenInfiniteOverlay, setYuyuchenInfiniteOverlay] =
    useState<ActiveYuyuchenInfinite | null>(null);
  const [vaChaosTransformCharge, setVaChaosTransformCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
  } | null>(null);
  const [vaChaosTransformOverlay, setVaChaosTransformOverlay] =
    useState<ActiveVaChaosTransform | null>(null);
  const [vaOrderReturnCharge, setVaOrderReturnCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
  } | null>(null);
  const [vaOrderReturnOverlay, setVaOrderReturnOverlay] =
    useState<ActiveVaOrderReturn | null>(null);
  const [haileyUltCharge, setHaileyUltCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'beam';
    targetIds: CombatantId[];
  } | null>(null);
  const [haileyUltOverlay, setHaileyUltOverlay] = useState<ActiveHaileyUltimate | null>(null);
  const [haileyBeamStrike, setHaileyBeamStrike] = useState<ActiveHaileyBeamStrike | null>(null);
  const [lushadelaPrayerCharge, setLushadelaPrayerCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
  } | null>(null);
  const [lushadelaPrayerOverlay, setLushadelaPrayerOverlay] =
    useState<ActiveLushadelaPrayer | null>(null);
  const [lushadelaMoonLink, setLushadelaMoonLink] = useState<ActiveLushadelaMoonLink | null>(null);
  const [celesaBeaconCharge, setCelesaBeaconCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'converging';
  } | null>(null);
  const [celesaBeaconOverlay, setCelesaBeaconOverlay] =
    useState<ActiveCelesaBeacon | null>(null);
  const [ineStarCharge, setIneStarCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'charging' | 'strike';
    targetId: CombatantId;
  } | null>(null);
  const [ineStarOverlay, setIneStarOverlay] = useState<ActiveIneStarbreaker | null>(null);
  const [ineStarStrike, setIneStarStrike] = useState<ActiveIneStarlightStrike | null>(null);
  const [ailanDaylilyCharge, setAilanDaylilyCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'ghost' | 'whiteLink';
    targetId: FighterId;
  } | null>(null);
  const [ailanDaylilyOverlay, setAilanDaylilyOverlay] = useState<ActiveAilanDaylily | null>(null);
  const [ailanWhiteLink, setAilanWhiteLink] = useState<ActiveAilanWhiteLink | null>(null);
  const [nitonaShenfengPhase, setNitonaShenfengPhase] =
    useState<ActiveNitonaPyramidStage | null>(null);
  const [nitonaShenfengOverlay, setNitonaShenfengOverlay] =
    useState<ActiveNitonaShenfeng | null>(null);
  const [sotetsuMountainCharge, setSotetsuMountainCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [sotetsuMountainOverlay, setSotetsuMountainOverlay] =
    useState<ActiveSotetsuMountain | null>(null);
  const [sotetsuBattlefieldQuake, setSotetsuBattlefieldQuake] = useState<{
    id: string;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [luoluoweiDelusionCharge, setLuoluoweiDelusionCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'flash' | 'halo';
  } | null>(null);
  const [luoluoweiDelusionOverlay, setLuoluoweiDelusionOverlay] =
    useState<ActiveLuoluoweiDelusion | null>(null);
  const [authorRockingHorseCharge, setAuthorRockingHorseCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'joyOut' | 'joyIn';
  } | null>(null);
  const [authorRockingHorseOverlay, setAuthorRockingHorseOverlay] =
    useState<ActiveAuthorRockingHorse | null>(null);
  const [daioshukeFloodCharge, setDaioshukeFloodCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'electricOut' | 'electricIn';
  } | null>(null);
  const [daioshukeFloodOverlay, setDaioshukeFloodOverlay] =
    useState<ActiveDaioshukeFlood | null>(null);
  const [kagetsukiHellGateCharge, setKagetsukiHellGateCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'clouds' | 'bloodBurst';
    targetId: CombatantId;
  } | null>(null);
  const [kagetsukiHellGateOverlay, setKagetsukiHellGateOverlay] =
    useState<ActiveKagetsukiHellGate | null>(null);
  const [manasBreezeCharge, setManasBreezeCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [manasBreezeOverlay, setManasBreezeOverlay] =
    useState<ActiveManasBreeze | null>(null);
  const [manasLifeWindSweep, setManasLifeWindSweep] = useState<{
    id: string;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [calawayLuckyCharge, setCalawayLuckyCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
    phase: 'gallop' | 'sparkles';
  } | null>(null);
  const [calawayLuckyOverlay, setCalawayLuckyOverlay] =
    useState<ActiveCalawayLuckyShot | null>(null);
  const [endaratFallCharge, setEndaratFallCharge] = useState<{
    id: string;
    fighterId: FighterId;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [endaratFallOverlay, setEndaratFallOverlay] =
    useState<ActiveEndaratFall | null>(null);
  const [endaratGhostFireSweep, setEndaratGhostFireSweep] = useState<{
    id: string;
    side: PlayerSide;
    playerName: string;
  } | null>(null);
  const [coldMoonOverlay, setColdMoonOverlay] = useState<ActiveColdMoonOverlay | null>(null);
  const [animSeq, setAnimSeq] = useState<number>(0);
  const [muted, setMuted] = useState<boolean>(getSoundMuted());
  const [bgmMuted, setBgmMutedState] = useState<boolean>(getBgmMuted());

  useEffect(() => {
    return subscribeAudioSettings(() => {
      const snap = getAudioSettingsSnapshot();
      setMuted(snap.soundMuted);
      setBgmMutedState(snap.bgmMuted);
    });
  }, []);
  const prefersReducedMotion = useReducedMotion();
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showCompendiumModal, setShowCompendiumModal] = useState(false);
  const [compendiumTab, setCompendiumTab] = useState<'characters' | 'climates'>('characters');
  const [compendiumCharId, setCompendiumCharId] = useState<CharacterId>('akatsuki');
  const [showVictorySpotlight, setShowVictorySpotlight] = useState(false);
  const [victorySpotlightDone, setVictorySpotlightDone] = useState(false);
  const [showVictoryModal, setShowVictoryModal] = useState(false);
  const [viewedCombatantByTeam, setViewedCombatantByTeam] = useState<{
    left: CombatantId;
    right: CombatantId;
  }>(() => {
    const active =
      getCombatant(initialBattle, initialBattle.activeFighterId) ?? initialBattle.fighters.left_0;
    return {
      left: active.side === 'left' ? active.id : 'left_0',
      right: active.side === 'right' ? active.id : 'right_0',
    };
  });
  const [pendingCardUid, setPendingCardUid] = useState<string | null>(null);
  const [pendingSwap, setPendingSwap] = useState<boolean>(false);
  const [isDiscardMode, setIsDiscardMode] = useState<boolean>(false);
  const [discardSelectedUids, setDiscardSelectedUids] = useState<string[]>([]);
  const [confirmBackToSelect, setConfirmBackToSelect] = useState<boolean>(false);
  const [victoryModalView, setVictoryModalView] = useState<'canvas' | 'logs'>('canvas');
  const [summaryReportTab, setSummaryReportTab] = useState<'important' | 'all'>('important');
  const [adventureBattleSpeed, setAdventureBattleSpeed] = useState<1 | 2>(() => {
    try {
      if (typeof window !== 'undefined') {
        return window.localStorage.getItem(ADVENTURE_SPEED_STORAGE_KEY) === '2' ? 2 : 1;
      }
    } catch {
      // Ignore storage access errors
    }
    return 1;
  });
  const [adventureSkipUltimates, setAdventureSkipUltimates] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        return window.localStorage.getItem(ADVENTURE_SKIP_ULTIMATES_STORAGE_KEY) === '1';
      }
    } catch {
      // Ignore storage access errors
    }
    return false;
  });
  const shouldAutoSkipAdventureCinematics = Boolean(adventureCtx && adventureSkipUltimates);
  const [returningToSelect, setReturningToSelect] = useState<boolean>(false);
  const [visionTargetId, setVisionTargetId] = useState<FighterId | null>(null);
  const [visionTypeChoice, setVisionTypeChoice] = useState<ShulkVisionType>('attack');
  const [imprisonTargetId, setImprisonTargetId] = useState<FighterId | null>(null);
  const [luoGuessModalCard, setLuoGuessModalCard] = useState<{
    fighterId: CombatantId;
    cardUid: string;
  } | null>(null);
  const [nitBurialModalCard, setNitBurialModalCard] = useState<{
    fighterId: CombatantId;
    cardUid: string;
  } | null>(null);
  const [isComboShaking, setIsComboShaking] = useState<boolean>(false);
  const [isCriticalHpShaking, setIsCriticalHpShaking] = useState<boolean>(false);
  const [cardDetailMode, setCardDetailMode] = useState<CardDescriptionMode>('concise');
  const [turnSecondsLeft, setTurnSecondsLeft] = useState<number>(TURN_ACTION_LIMIT_SECONDS);
  const [showEntryTransition, setShowEntryTransition] = useState<boolean>(() => {
    return !initialBattle.winner && initialBattle.round === 1;
  });

  const timersRef = useRef<number[]>([]);
  const comboShakeTimerRef = useRef<number | null>(null);
  const criticalHpShakeTimerRef = useRef<number | null>(null);
  const prevCriticalHpIdsRef = useRef<Set<string>>(new Set());
  const knownHandCardUidsRef = useRef<Set<string>>(new Set());
  const cutInTimersRef = useRef<{ left: number | null; right: number | null }>({
    left: null,
    right: null,
  });
  const pendingTimerRef = useRef<number | null>(null);
  const confirmBackTimerRef = useRef<number | null>(null);
  const liChargeTimerRef = useRef<number | null>(null);
  const pendingLiUltimateRef = useRef<PendingCinematicResolution | null>(null);
  const akatsukiEdgeTimerRef = useRef<number | null>(null);
  const pendingAkatsukiEdgeRef = useRef<PendingCinematicResolution | null>(null);
  const yuyuchenInfiniteTimerRef = useRef<number | null>(null);
  const pendingYuyuchenInfiniteRef = useRef<PendingCinematicResolution | null>(null);
  const vaChaosTransformTimerRef = useRef<number | null>(null);
  const pendingVaChaosTransformRef = useRef<PendingCinematicResolution | null>(null);
  const vaOrderReturnTimerRef = useRef<number | null>(null);
  const pendingVaOrderReturnRef = useRef<PendingCinematicResolution | null>(null);
  const haileyUltTimerRef = useRef<number | null>(null);
  const pendingHaileyUltRef = useRef<PendingCinematicResolution | null>(null);
  const lushadelaPrayerTimerRef = useRef<number | null>(null);
  const pendingLushadelaPrayerRef = useRef<PendingCinematicResolution | null>(null);
  const celesaBeaconTimerRef = useRef<number | null>(null);
  const pendingCelesaBeaconRef = useRef<PendingCinematicResolution | null>(null);
  const ineStarTimerRef = useRef<number | null>(null);
  const pendingIneStarRef = useRef<PendingCinematicResolution | null>(null);
  const ailanDaylilyTimerRef = useRef<number | null>(null);
  const nitonaShenfengTimerRef = useRef<number | null>(null);
  const pendingNitonaShenfengRef = useRef<PendingCinematicResolution | null>(null);
  const sotetsuMountainTimerRef = useRef<number | null>(null);
  const sotetsuQuakeTimerRef = useRef<number | null>(null);
  const pendingSotetsuMountainRef = useRef<PendingCinematicResolution | null>(null);
  const luoluoweiDelusionTimerRef = useRef<number | null>(null);
  const pendingLuoluoweiDelusionRef = useRef<PendingCinematicResolution | null>(null);
  const authorRockingHorseTimerRef = useRef<number | null>(null);
  const pendingAuthorRockingHorseRef = useRef<PendingCinematicResolution | null>(null);
  const daioshukeFloodTimerRef = useRef<number | null>(null);
  const pendingDaioshukeFloodRef = useRef<PendingCinematicResolution | null>(null);
  const kagetsukiHellGateTimerRef = useRef<number | null>(null);
  const pendingKagetsukiHellGateRef = useRef<PendingCinematicResolution | null>(null);
  const manasBreezeTimerRef = useRef<number | null>(null);
  const manasWindSweepTimerRef = useRef<number | null>(null);
  const pendingManasBreezeRef = useRef<PendingCinematicResolution | null>(null);
  const calawayLuckyTimerRef = useRef<number | null>(null);
  const calawayLuckySparkleTimerRef = useRef<number | null>(null);
  const pendingCalawayLuckyRef = useRef<PendingCinematicResolution | null>(null);
  const endaratFallTimerRef = useRef<number | null>(null);
  const endaratGhostSweepTimerRef = useRef<number | null>(null);
  const pendingEndaratFallRef = useRef<PendingCinematicResolution | null>(null);
  const coldMoonTimerRef = useRef<number | null>(null);
  const latestBattleRef = useRef<BattleState>(battle);
  latestBattleRef.current = battle;
  const lastOnlineMatchSeqRef = useRef<number | undefined>(onlineCtx?.room.matchSeq);
  const playedOpeningKeyRef = useRef<string | null>(null);
  const playedImprisonKeyRef = useRef<string | null>(null);
  const whiteShadowHoldUntilRef = useRef<number>(0);
  const animSeqRef = useRef<number>(0);
  const lastProcessedOnlineSeqRef = useRef<number>(onlineCtx?.lastBattleEvent?.seq ?? 0);

  const effectiveBattleSpeed: 1 | 2 = adventureCtx ? adventureBattleSpeed : 1;
  const effectiveSpeedRef = useRef<1 | 2>(effectiveBattleSpeed);
  effectiveSpeedRef.current = effectiveBattleSpeed;

  const scaleSpeedMs = useCallback(
    (ms: number) => (effectiveSpeedRef.current === 2 ? Math.max(40, Math.round(ms / 2)) : ms),
    []
  );

  const handleToggleAdventureSpeed = useCallback(() => {
    setAdventureBattleSpeed((prev) => {
      const next: 1 | 2 = prev === 2 ? 1 : 2;
      try {
        window.localStorage.setItem(ADVENTURE_SPEED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const isIntroPending = showEntryTransition;

  const entryLeftPreviews = useMemo<BattleEntryFighterPreview[]>(
    () =>
      getOrderedTeamFighterIds(battle, 'left').map((fid) => {
        const fighter = battle.fighters[fid];
        const def = getEffectiveCharacterDefinition(
          fighter.charId,
          battle.difficulty ?? 'normal'
        );
        return {
          id: fighter.id,
          name: def.name,
          title: def.title,
          characterClass: def.characterClass,
          portraitUrl: def.portraitUrl,
          accentColor: def.accentColor,
          slot: fighter.slot,
        };
      }),
    [battle]
  );

  const entryRightPreviews = useMemo<BattleEntryFighterPreview[]>(
    () =>
      getOrderedTeamFighterIds(battle, 'right').map((fid) => {
        const fighter = battle.fighters[fid];
        const def = getEffectiveCharacterDefinition(
          fighter.charId,
          battle.difficulty ?? 'normal'
        );
        return {
          id: fighter.id,
          name: def.name,
          title: def.title,
          characterClass: def.characterClass,
          portraitUrl: def.portraitUrl,
          accentColor: def.accentColor,
          slot: fighter.slot,
        };
      }),
    [battle]
  );

  const handleCompleteEntryTransition = useCallback(() => {
    setShowEntryTransition(false);
  }, []);

  const isLiCinematicBusy = Boolean(
    liUltimate ||
      liUltimateCharge ||
      isLiWaterCurtainActive ||
      akatsukiEdgeOverlay ||
      akatsukiEdgeCharge ||
      yuyuchenInfiniteOverlay ||
      yuyuchenInfiniteCharge ||
      vaChaosTransformOverlay ||
      vaChaosTransformCharge ||
      vaOrderReturnOverlay ||
      vaOrderReturnCharge ||
      haileyUltOverlay ||
      haileyUltCharge ||
      haileyBeamStrike ||
      lushadelaPrayerOverlay ||
      lushadelaPrayerCharge ||
      lushadelaMoonLink ||
      celesaBeaconOverlay ||
      celesaBeaconCharge ||
      ineStarOverlay ||
      ineStarCharge ||
      ineStarStrike ||
      ailanDaylilyOverlay ||
      ailanDaylilyCharge ||
      ailanWhiteLink ||
      nitonaShenfengOverlay ||
      nitonaShenfengPhase ||
      sotetsuMountainCharge ||
      sotetsuMountainOverlay ||
      sotetsuBattlefieldQuake ||
      luoluoweiDelusionCharge ||
      luoluoweiDelusionOverlay ||
      authorRockingHorseCharge ||
      authorRockingHorseOverlay ||
      daioshukeFloodCharge ||
      daioshukeFloodOverlay ||
      kagetsukiHellGateCharge ||
      kagetsukiHellGateOverlay ||
      manasBreezeCharge ||
      manasBreezeOverlay ||
      manasLifeWindSweep ||
      calawayLuckyCharge ||
      calawayLuckyOverlay ||
      endaratFallCharge ||
      endaratFallOverlay ||
      endaratGhostFireSweep
  );

  const [unlockedAchievementsToast, setUnlockedAchievementsToast] = useState<
    AchievementDefinition[]
  >([]);
  const recordedStartMatchRef = useRef<string | null>(null);
  const recordedResultMatchRef = useRef<string | null>(null);

  const enqueueUnlockedAchievements = useCallback((items: AchievementDefinition[]) => {
    if (items.length === 0) return;
    setUnlockedAchievementsToast((prev) => {
      const seen = new Set(prev.map((a) => a.id));
      const additions = items.filter((a) => !seen.has(a.id));
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
  }, []);

  // Record used characters when a battle starts (or rematches)
  useEffect(() => {
    const localSide: PlayerSide = onlineCtx ? onlineCtx.yourSide : 'left';
    const matchKey = `${onlineCtx?.room.matchSeq ?? 'local'}:${battle.format}:${getTeamFighterIds(
      localSide,
      battle.format
    )
      .map((fid) => battle.fighters[fid].charId)
      .join(',')}`;
    if (recordedStartMatchRef.current === matchKey) return;
    recordedStartMatchRef.current = matchKey;

    const usedIds: CharacterId[] =
      !onlineCtx && matchMode === 'HUMAN'
        ? getAllFighterIds(battle.format).map((fid) => battle.fighters[fid].charId)
        : getTeamFighterIds(localSide, battle.format).map((fid) => battle.fighters[fid].charId);
    const { newlyUnlocked } = recordMatchStart(usedIds);
    enqueueUnlockedAchievements(newlyUnlocked);
  }, [battle, matchMode, onlineCtx, enqueueUnlockedAchievements]);

  // Record match victory/defeat, win streaks, and format wins once per battle
  useEffect(() => {
    if (!battle.winner) {
      recordedResultMatchRef.current = null;
      return;
    }
    const resultKey = `${onlineCtx?.room.matchSeq ?? 'local'}:${battle.winner}`;
    if (recordedResultMatchRef.current === resultKey) return;
    recordedResultMatchRef.current = resultKey;

    const localSide: PlayerSide = onlineCtx ? onlineCtx.yourSide : 'left';
    const usedIds: CharacterId[] =
      !onlineCtx && matchMode === 'HUMAN'
        ? getAllFighterIds(battle.format).map((fid) => battle.fighters[fid].charId)
        : getTeamFighterIds(localSide, battle.format).map((fid) => battle.fighters[fid].charId);

    const { newlyUnlocked } = recordMatchResult({
      didWin: battle.winner === localSide,
      format: battle.format,
      usedCharIds: usedIds,
    });
    enqueueUnlockedAchievements(newlyUnlocked);
  }, [battle, matchMode, onlineCtx, enqueueUnlockedAchievements]);

  // Show attribute-themed victory close-up card first on decisive wins, then proceed to full settlement modal
  useEffect(() => {
    if (!battle.winner || isLiCinematicBusy) {
      setShowVictorySpotlight(false);
      setShowVictoryModal(false);
      if (!battle.winner) {
        setVictorySpotlightDone(false);
        setVictoryModalView('canvas');
      }
      return;
    }

    if (battle.winner === 'DRAW' || victorySpotlightDone) {
      setShowVictorySpotlight(false);
      const delayMs = victorySpotlightDone ? 0 : prefersReducedMotion ? 180 : scaleSpeedMs(900);
      const id = window.setTimeout(() => setShowVictoryModal(true), delayMs);
      return () => window.clearTimeout(id);
    }

    setShowVictoryModal(false);
    const delayMs = prefersReducedMotion ? 160 : scaleSpeedMs(480);
    const id = window.setTimeout(() => setShowVictorySpotlight(true), delayMs);
    return () => window.clearTimeout(id);
  }, [
    battle.winner,
    isLiCinematicBusy,
    victorySpotlightDone,
    prefersReducedMotion,
    effectiveBattleSpeed,
    scaleSpeedMs,
  ]);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const triggerComboShake = useCallback(() => {
    if (prefersReducedMotion) return;
    if (comboShakeTimerRef.current !== null) {
      window.clearTimeout(comboShakeTimerRef.current);
      comboShakeTimerRef.current = null;
    }
    setIsComboShaking(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setIsComboShaking(true);
        comboShakeTimerRef.current = window.setTimeout(() => {
          comboShakeTimerRef.current = null;
          setIsComboShaking(false);
        }, scaleSpeedMs(440));
      });
    });
  }, [prefersReducedMotion, scaleSpeedMs]);

  const triggerCriticalHpShake = useCallback(() => {
    if (prefersReducedMotion) return;
    if (criticalHpShakeTimerRef.current !== null) {
      window.clearTimeout(criticalHpShakeTimerRef.current);
      criticalHpShakeTimerRef.current = null;
    }
    setIsCriticalHpShaking(false);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        setIsCriticalHpShaking(true);
        criticalHpShakeTimerRef.current = window.setTimeout(() => {
          criticalHpShakeTimerRef.current = null;
          setIsCriticalHpShaking(false);
        }, scaleSpeedMs(460));
      });
    });
  }, [prefersReducedMotion, scaleSpeedMs]);

  const hasCriticalHpFighter = useMemo(() => {
    return getAllFighterIds(battle.format).some((fid) => {
      const f = battle.fighters[fid];
      return isFighterAlive(f) && f.maxHp > 0 && (f.hp / f.maxHp) * 100 < 25;
    });
  }, [battle.format, battle.fighters]);

  useEffect(() => {
    const currentCriticalIds = new Set<string>();
    for (const fid of getAllFighterIds(battle.format)) {
      const f = battle.fighters[fid];
      if (isFighterAlive(f) && f.maxHp > 0 && (f.hp / f.maxHp) * 100 < 25) {
        currentCriticalIds.add(fid);
      }
    }

    let enteredCritical = false;
    currentCriticalIds.forEach((fid) => {
      if (!prevCriticalHpIdsRef.current.has(fid)) {
        enteredCritical = true;
      }
    });
    prevCriticalHpIdsRef.current = currentCriticalIds;

    if (enteredCritical && !battle.winner && !showEntryTransition && !isLiCinematicBusy) {
      triggerCriticalHpShake();
    }
  }, [
    battle.format,
    battle.fighters,
    battle.winner,
    showEntryTransition,
    isLiCinematicBusy,
    triggerCriticalHpShake,
  ]);

  const triggerCombatVfxFromEffects = useCallback(
    (
      effects: FloatingEffect[],
      actorMeta?: {
        attackerId: CombatantId;
        targetMaxHp?: number;
        isUltimateOrHeavy?: boolean;
      }
    ) => {
      if (effects.length === 0) return;
      const updates: Array<{
        fid: CombatantId;
        key: keyof FighterCombatVfx;
        seq: number;
        durationMs: number;
      }> = [];
      const seen = new Set<string>();
      const pushUpdate = (fid: CombatantId, key: keyof FighterCombatVfx, durationMs: number) => {
        const dedupeKey = `${fid}:${key}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        animSeqRef.current += 1;
        updates.push({ fid, key, seq: animSeqRef.current, durationMs });
      };

      let totalDealtToEnemies = 0;
      const combatVfxMs = scaleSpeedMs(COMBAT_VFX_DURATION_MS);
      const emotionBurstMs = scaleSpeedMs(EMOTION_BURST_DURATION_MS);
      for (const fx of effects) {
        if (fx.tone === 'damage' || fx.tone === 'trueDamage') {
          pushUpdate(fx.fighterId, 'damageSeq', combatVfxMs);
          if (actorMeta && fx.fighterId !== actorMeta.attackerId) {
            const match = fx.text.match(/-(\d+)/);
            if (match) {
              totalDealtToEnemies += Number(match[1]);
            }
          }
        } else if (fx.tone === 'heal') {
          pushUpdate(fx.fighterId, 'healSeq', combatVfxMs);
        } else if (fx.tone === 'speedUp') {
          pushUpdate(fx.fighterId, 'speedUpSeq', combatVfxMs);
        } else if (fx.tone === 'speedDown') {
          pushUpdate(fx.fighterId, 'speedDownSeq', combatVfxMs);
          pushUpdate(fx.fighterId, 'debuffSeq', emotionBurstMs);
        } else if (fx.tone === 'debuff') {
          pushUpdate(fx.fighterId, 'debuffSeq', emotionBurstMs);
        } else if (fx.tone === 'parry') {
          pushUpdate(fx.fighterId, 'parrySeq', emotionBurstMs);
        }
      }

      if (actorMeta) {
        const massiveThreshold = actorMeta.targetMaxHp
          ? Math.min(120, Math.round(actorMeta.targetMaxHp * 0.16))
          : 120;
        if (
          totalDealtToEnemies >= massiveThreshold ||
          (actorMeta.isUltimateOrHeavy && totalDealtToEnemies >= 80)
        ) {
          pushUpdate(actorMeta.attackerId, 'massiveDealSeq', emotionBurstMs);
        }
      }

      if (updates.length === 0) return;

      setFighterCombatVfx((prev) => {
        const next = { ...prev };
        for (const u of updates) {
          next[u.fid] = { ...(next[u.fid] ?? ZERO_COMBAT_VFX), [u.key]: u.seq };
        }
        return next;
      });

      const byDuration = new Map<number, typeof updates>();
      for (const u of updates) {
        const list = byDuration.get(u.durationMs) ?? [];
        list.push(u);
        byDuration.set(u.durationMs, list);
      }

      byDuration.forEach((group, durationMs) => {
        scheduleTimeout(() => {
          setFighterCombatVfx((prev) => {
            const next = { ...prev };
            let changed = false;
            for (const u of group) {
              if (next[u.fid] && next[u.fid][u.key] === u.seq) {
                next[u.fid] = { ...next[u.fid], [u.key]: 0 };
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }, durationMs);
      });
    },
    [scheduleTimeout, scaleSpeedMs]
  );

  const clearPendingOnlineAction = useCallback(() => {
    setPendingCardUid(null);
    setPendingSwap(false);
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, []);

  // Preload card-specific action-pose illustrations for all fighters in the match
  useEffect(() => {
    const ids = getAllFighterIds(battle.format).map((fid) => battle.fighters[fid].charId);
    preloadActionPortraits(ids);
  }, [battle.format, battle.fighters]);

  useEffect(() => {
    if (isOnline) return;
    setBattle(initialBattle);
    setFloatingEffects([]);
    setFighterCombatVfx(EMPTY_COMBAT_VFX);
    setHitFighters(EMPTY_HITS);
    setActionAnim(null);
    setSideCutIns({ left: null, right: null });
    if (liChargeTimerRef.current !== null) {
      window.clearTimeout(liChargeTimerRef.current);
      liChargeTimerRef.current = null;
    }
    if (akatsukiEdgeTimerRef.current !== null) {
      window.clearTimeout(akatsukiEdgeTimerRef.current);
      akatsukiEdgeTimerRef.current = null;
    }
    if (yuyuchenInfiniteTimerRef.current !== null) {
      window.clearTimeout(yuyuchenInfiniteTimerRef.current);
      yuyuchenInfiniteTimerRef.current = null;
    }
    if (vaChaosTransformTimerRef.current !== null) {
      window.clearTimeout(vaChaosTransformTimerRef.current);
      vaChaosTransformTimerRef.current = null;
    }
    if (vaOrderReturnTimerRef.current !== null) {
      window.clearTimeout(vaOrderReturnTimerRef.current);
      vaOrderReturnTimerRef.current = null;
    }
    if (haileyUltTimerRef.current !== null) {
      window.clearTimeout(haileyUltTimerRef.current);
      haileyUltTimerRef.current = null;
    }
    if (lushadelaPrayerTimerRef.current !== null) {
      window.clearTimeout(lushadelaPrayerTimerRef.current);
      lushadelaPrayerTimerRef.current = null;
    }
    if (celesaBeaconTimerRef.current !== null) {
      window.clearTimeout(celesaBeaconTimerRef.current);
      celesaBeaconTimerRef.current = null;
    }
    if (ineStarTimerRef.current !== null) {
      window.clearTimeout(ineStarTimerRef.current);
      ineStarTimerRef.current = null;
    }
    if (ailanDaylilyTimerRef.current !== null) {
      window.clearTimeout(ailanDaylilyTimerRef.current);
      ailanDaylilyTimerRef.current = null;
    }
    if (nitonaShenfengTimerRef.current !== null) {
      window.clearTimeout(nitonaShenfengTimerRef.current);
      nitonaShenfengTimerRef.current = null;
    }
    if (sotetsuMountainTimerRef.current !== null) {
      window.clearTimeout(sotetsuMountainTimerRef.current);
      sotetsuMountainTimerRef.current = null;
    }
    if (sotetsuQuakeTimerRef.current !== null) {
      window.clearTimeout(sotetsuQuakeTimerRef.current);
      sotetsuQuakeTimerRef.current = null;
    }
    if (luoluoweiDelusionTimerRef.current !== null) {
      window.clearTimeout(luoluoweiDelusionTimerRef.current);
      luoluoweiDelusionTimerRef.current = null;
    }
    if (authorRockingHorseTimerRef.current !== null) {
      window.clearTimeout(authorRockingHorseTimerRef.current);
      authorRockingHorseTimerRef.current = null;
    }
    if (daioshukeFloodTimerRef.current !== null) {
      window.clearTimeout(daioshukeFloodTimerRef.current);
      daioshukeFloodTimerRef.current = null;
    }
    if (kagetsukiHellGateTimerRef.current !== null) {
      window.clearTimeout(kagetsukiHellGateTimerRef.current);
      kagetsukiHellGateTimerRef.current = null;
    }
    if (manasBreezeTimerRef.current !== null) {
      window.clearTimeout(manasBreezeTimerRef.current);
      manasBreezeTimerRef.current = null;
    }
    if (manasWindSweepTimerRef.current !== null) {
      window.clearTimeout(manasWindSweepTimerRef.current);
      manasWindSweepTimerRef.current = null;
    }
    if (calawayLuckyTimerRef.current !== null) {
      window.clearTimeout(calawayLuckyTimerRef.current);
      calawayLuckyTimerRef.current = null;
    }
    if (calawayLuckySparkleTimerRef.current !== null) {
      window.clearTimeout(calawayLuckySparkleTimerRef.current);
      calawayLuckySparkleTimerRef.current = null;
    }
    if (endaratFallTimerRef.current !== null) {
      window.clearTimeout(endaratFallTimerRef.current);
      endaratFallTimerRef.current = null;
    }
    if (endaratGhostSweepTimerRef.current !== null) {
      window.clearTimeout(endaratGhostSweepTimerRef.current);
      endaratGhostSweepTimerRef.current = null;
    }
    if (coldMoonTimerRef.current !== null) {
      window.clearTimeout(coldMoonTimerRef.current);
      coldMoonTimerRef.current = null;
    }
    pendingLiUltimateRef.current = null;
    pendingAkatsukiEdgeRef.current = null;
    pendingYuyuchenInfiniteRef.current = null;
    pendingVaChaosTransformRef.current = null;
    pendingVaOrderReturnRef.current = null;
    pendingHaileyUltRef.current = null;
    pendingLushadelaPrayerRef.current = null;
    pendingCelesaBeaconRef.current = null;
    pendingIneStarRef.current = null;
    pendingNitonaShenfengRef.current = null;
    pendingSotetsuMountainRef.current = null;
    pendingLuoluoweiDelusionRef.current = null;
    pendingAuthorRockingHorseRef.current = null;
    pendingDaioshukeFloodRef.current = null;
    pendingKagetsukiHellGateRef.current = null;
    pendingManasBreezeRef.current = null;
    pendingCalawayLuckyRef.current = null;
    pendingEndaratFallRef.current = null;
    playedImprisonKeyRef.current = null;
    setLiUltimateCharge(null);
    setLiUltimate(null);
    setWaterCurtainSeq(0);
    setIsLiWaterCurtainActive(false);
    setAkatsukiEdgeCharge(null);
    setAkatsukiEdgeOverlay(null);
    setYuyuchenInfiniteCharge(null);
    setYuyuchenInfiniteOverlay(null);
    setVaChaosTransformCharge(null);
    setVaChaosTransformOverlay(null);
    setVaOrderReturnCharge(null);
    setVaOrderReturnOverlay(null);
    setHaileyUltCharge(null);
    setHaileyUltOverlay(null);
    setHaileyBeamStrike(null);
    setLushadelaPrayerCharge(null);
    setLushadelaPrayerOverlay(null);
    setLushadelaMoonLink(null);
    setCelesaBeaconCharge(null);
    setCelesaBeaconOverlay(null);
    setIneStarCharge(null);
    setIneStarOverlay(null);
    setIneStarStrike(null);
    setAilanDaylilyCharge(null);
    setAilanDaylilyOverlay(null);
    setAilanWhiteLink(null);
    setNitonaShenfengPhase(null);
    setNitonaShenfengOverlay(null);
    setSotetsuMountainCharge(null);
    setSotetsuMountainOverlay(null);
    setSotetsuBattlefieldQuake(null);
    setLuoluoweiDelusionCharge(null);
    setLuoluoweiDelusionOverlay(null);
    setAuthorRockingHorseCharge(null);
    setAuthorRockingHorseOverlay(null);
    setDaioshukeFloodCharge(null);
    setDaioshukeFloodOverlay(null);
    setKagetsukiHellGateCharge(null);
    setKagetsukiHellGateOverlay(null);
    setManasBreezeCharge(null);
    setManasBreezeOverlay(null);
    setManasLifeWindSweep(null);
    setCalawayLuckyCharge(null);
    setCalawayLuckyOverlay(null);
    setEndaratFallCharge(null);
    setEndaratFallOverlay(null);
    setEndaratGhostFireSweep(null);
    setColdMoonOverlay(null);
    setShowVictorySpotlight(false);
    setVictorySpotlightDone(false);
    setShowVictoryModal(false);
    setIsCriticalHpShaking(false);
    prevCriticalHpIdsRef.current = new Set();
    knownHandCardUidsRef.current.clear();
    if (criticalHpShakeTimerRef.current !== null) {
      window.clearTimeout(criticalHpShakeTimerRef.current);
      criticalHpShakeTimerRef.current = null;
    }
    clearQueuedCombatAudio();
    setCinematicAudioOverride(false);
    const active =
      getCombatant(initialBattle, initialBattle.activeFighterId) ?? initialBattle.fighters.left_0;
    setViewedCombatantByTeam({
      left: active.side === 'left' ? active.id : 'left_0',
      right: active.side === 'right' ? active.id : 'right_0',
    });
  }, [initialBattle, isOnline]);

  // Sync authoritative server state in ONLINE mode
  useEffect(() => {
    if (isOnline && onlineCtx?.room.phase === 'BATTLE' && onlineCtx.room.battle) {
      const matchSeqChanged = lastOnlineMatchSeqRef.current !== onlineCtx.room.matchSeq;
      lastOnlineMatchSeqRef.current = onlineCtx.room.matchSeq;
      if (matchSeqChanged) {
        if (liChargeTimerRef.current !== null) {
          window.clearTimeout(liChargeTimerRef.current);
          liChargeTimerRef.current = null;
        }
        if (akatsukiEdgeTimerRef.current !== null) {
          window.clearTimeout(akatsukiEdgeTimerRef.current);
          akatsukiEdgeTimerRef.current = null;
        }
        if (yuyuchenInfiniteTimerRef.current !== null) {
          window.clearTimeout(yuyuchenInfiniteTimerRef.current);
          yuyuchenInfiniteTimerRef.current = null;
        }
        if (vaChaosTransformTimerRef.current !== null) {
          window.clearTimeout(vaChaosTransformTimerRef.current);
          vaChaosTransformTimerRef.current = null;
        }
        if (vaOrderReturnTimerRef.current !== null) {
          window.clearTimeout(vaOrderReturnTimerRef.current);
          vaOrderReturnTimerRef.current = null;
        }
        if (haileyUltTimerRef.current !== null) {
          window.clearTimeout(haileyUltTimerRef.current);
          haileyUltTimerRef.current = null;
        }
        if (lushadelaPrayerTimerRef.current !== null) {
          window.clearTimeout(lushadelaPrayerTimerRef.current);
          lushadelaPrayerTimerRef.current = null;
        }
        if (celesaBeaconTimerRef.current !== null) {
          window.clearTimeout(celesaBeaconTimerRef.current);
          celesaBeaconTimerRef.current = null;
        }
        if (ineStarTimerRef.current !== null) {
          window.clearTimeout(ineStarTimerRef.current);
          ineStarTimerRef.current = null;
        }
        if (ailanDaylilyTimerRef.current !== null) {
          window.clearTimeout(ailanDaylilyTimerRef.current);
          ailanDaylilyTimerRef.current = null;
        }
        if (nitonaShenfengTimerRef.current !== null) {
          window.clearTimeout(nitonaShenfengTimerRef.current);
          nitonaShenfengTimerRef.current = null;
        }
        if (sotetsuMountainTimerRef.current !== null) {
          window.clearTimeout(sotetsuMountainTimerRef.current);
          sotetsuMountainTimerRef.current = null;
        }
        if (sotetsuQuakeTimerRef.current !== null) {
          window.clearTimeout(sotetsuQuakeTimerRef.current);
          sotetsuQuakeTimerRef.current = null;
        }
        if (luoluoweiDelusionTimerRef.current !== null) {
          window.clearTimeout(luoluoweiDelusionTimerRef.current);
          luoluoweiDelusionTimerRef.current = null;
        }
        if (authorRockingHorseTimerRef.current !== null) {
          window.clearTimeout(authorRockingHorseTimerRef.current);
          authorRockingHorseTimerRef.current = null;
        }
        if (daioshukeFloodTimerRef.current !== null) {
          window.clearTimeout(daioshukeFloodTimerRef.current);
          daioshukeFloodTimerRef.current = null;
        }
        if (kagetsukiHellGateTimerRef.current !== null) {
          window.clearTimeout(kagetsukiHellGateTimerRef.current);
          kagetsukiHellGateTimerRef.current = null;
        }
        if (manasBreezeTimerRef.current !== null) {
          window.clearTimeout(manasBreezeTimerRef.current);
          manasBreezeTimerRef.current = null;
        }
        if (manasWindSweepTimerRef.current !== null) {
          window.clearTimeout(manasWindSweepTimerRef.current);
          manasWindSweepTimerRef.current = null;
        }
        if (calawayLuckyTimerRef.current !== null) {
          window.clearTimeout(calawayLuckyTimerRef.current);
          calawayLuckyTimerRef.current = null;
        }
        if (calawayLuckySparkleTimerRef.current !== null) {
          window.clearTimeout(calawayLuckySparkleTimerRef.current);
          calawayLuckySparkleTimerRef.current = null;
        }
        if (endaratFallTimerRef.current !== null) {
          window.clearTimeout(endaratFallTimerRef.current);
          endaratFallTimerRef.current = null;
        }
        if (endaratGhostSweepTimerRef.current !== null) {
          window.clearTimeout(endaratGhostSweepTimerRef.current);
          endaratGhostSweepTimerRef.current = null;
        }
        if (coldMoonTimerRef.current !== null) {
          window.clearTimeout(coldMoonTimerRef.current);
          coldMoonTimerRef.current = null;
        }
        pendingLiUltimateRef.current = null;
        pendingAkatsukiEdgeRef.current = null;
        pendingYuyuchenInfiniteRef.current = null;
        pendingVaChaosTransformRef.current = null;
        pendingVaOrderReturnRef.current = null;
        pendingHaileyUltRef.current = null;
        pendingLushadelaPrayerRef.current = null;
        pendingCelesaBeaconRef.current = null;
        pendingIneStarRef.current = null;
        pendingNitonaShenfengRef.current = null;
        pendingSotetsuMountainRef.current = null;
        pendingLuoluoweiDelusionRef.current = null;
        pendingAuthorRockingHorseRef.current = null;
        pendingDaioshukeFloodRef.current = null;
        pendingKagetsukiHellGateRef.current = null;
        pendingManasBreezeRef.current = null;
        pendingCalawayLuckyRef.current = null;
        pendingEndaratFallRef.current = null;
        playedImprisonKeyRef.current = null;
        setLiUltimateCharge(null);
        setLiUltimate(null);
        setWaterCurtainSeq(0);
        setIsLiWaterCurtainActive(false);
        setAkatsukiEdgeCharge(null);
        setAkatsukiEdgeOverlay(null);
        setYuyuchenInfiniteCharge(null);
        setYuyuchenInfiniteOverlay(null);
        setVaChaosTransformCharge(null);
        setVaChaosTransformOverlay(null);
        setVaOrderReturnCharge(null);
        setVaOrderReturnOverlay(null);
        setHaileyUltCharge(null);
        setHaileyUltOverlay(null);
        setHaileyBeamStrike(null);
        setLushadelaPrayerCharge(null);
        setLushadelaPrayerOverlay(null);
        setLushadelaMoonLink(null);
        setCelesaBeaconCharge(null);
        setCelesaBeaconOverlay(null);
        setIneStarCharge(null);
        setIneStarOverlay(null);
        setIneStarStrike(null);
        setAilanDaylilyCharge(null);
        setAilanDaylilyOverlay(null);
        setAilanWhiteLink(null);
        setNitonaShenfengPhase(null);
        setNitonaShenfengOverlay(null);
        setSotetsuMountainCharge(null);
        setSotetsuMountainOverlay(null);
        setSotetsuBattlefieldQuake(null);
        setLuoluoweiDelusionCharge(null);
        setLuoluoweiDelusionOverlay(null);
        setAuthorRockingHorseCharge(null);
        setAuthorRockingHorseOverlay(null);
        setDaioshukeFloodCharge(null);
        setDaioshukeFloodOverlay(null);
        setKagetsukiHellGateCharge(null);
        setKagetsukiHellGateOverlay(null);
        setManasBreezeCharge(null);
        setManasBreezeOverlay(null);
        setManasLifeWindSweep(null);
        setCalawayLuckyCharge(null);
        setCalawayLuckyOverlay(null);
        setEndaratFallCharge(null);
        setEndaratFallOverlay(null);
        setEndaratGhostFireSweep(null);
        setColdMoonOverlay(null);
        setShowVictorySpotlight(false);
        setVictorySpotlightDone(false);
        setShowVictoryModal(false);
        setIsCriticalHpShaking(false);
        prevCriticalHpIdsRef.current = new Set();
        knownHandCardUidsRef.current.clear();
        if (criticalHpShakeTimerRef.current !== null) {
          window.clearTimeout(criticalHpShakeTimerRef.current);
          criticalHpShakeTimerRef.current = null;
        }
        clearQueuedCombatAudio();
        setCinematicAudioOverride(false);
        setBattle(onlineCtx.room.battle);
        return;
      }
      // Defer visual state update while a cinematic sequence is playing
      if (pendingLiUltimateRef.current) {
        if (pendingLiUltimateRef.current.mode === 'online') {
          pendingLiUltimateRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingAkatsukiEdgeRef.current) {
        if (pendingAkatsukiEdgeRef.current.mode === 'online') {
          pendingAkatsukiEdgeRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingYuyuchenInfiniteRef.current) {
        if (pendingYuyuchenInfiniteRef.current.mode === 'online') {
          pendingYuyuchenInfiniteRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingVaChaosTransformRef.current) {
        if (pendingVaChaosTransformRef.current.mode === 'online') {
          pendingVaChaosTransformRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingVaOrderReturnRef.current) {
        if (pendingVaOrderReturnRef.current.mode === 'online') {
          pendingVaOrderReturnRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingHaileyUltRef.current) {
        if (pendingHaileyUltRef.current.mode === 'online') {
          pendingHaileyUltRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingLushadelaPrayerRef.current) {
        if (pendingLushadelaPrayerRef.current.mode === 'online') {
          pendingLushadelaPrayerRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingCelesaBeaconRef.current) {
        if (pendingCelesaBeaconRef.current.mode === 'online') {
          pendingCelesaBeaconRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingIneStarRef.current) {
        if (pendingIneStarRef.current.mode === 'online') {
          pendingIneStarRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingNitonaShenfengRef.current) {
        if (pendingNitonaShenfengRef.current.mode === 'online') {
          pendingNitonaShenfengRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingAuthorRockingHorseRef.current) {
        if (pendingAuthorRockingHorseRef.current.mode === 'online') {
          pendingAuthorRockingHorseRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingDaioshukeFloodRef.current) {
        if (pendingDaioshukeFloodRef.current.mode === 'online') {
          pendingDaioshukeFloodRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingKagetsukiHellGateRef.current) {
        if (pendingKagetsukiHellGateRef.current.mode === 'online') {
          pendingKagetsukiHellGateRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingManasBreezeRef.current) {
        if (pendingManasBreezeRef.current.mode === 'online') {
          pendingManasBreezeRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      if (pendingCalawayLuckyRef.current) {
        if (pendingCalawayLuckyRef.current.mode === 'online') {
          pendingCalawayLuckyRef.current.nextState = onlineCtx.room.battle;
        }
        return;
      }
      // Guard against premature sync on the same render a new cinematic battle:event arrives
      const incomingEv = onlineCtx.lastBattleEvent;
      if (
        incomingEv &&
        incomingEv.seq !== lastProcessedOnlineSeqRef.current &&
        incomingEv.room.phase === 'BATTLE' &&
        incomingEv.room.matchSeq === onlineCtx.room.matchSeq &&
        incomingEv.room.version >= onlineCtx.room.version
      ) {
        const incomingDefId = incomingEv.playedBy?.card?.defId;
        const incomingWhiteShadow = Boolean(
          incomingEv.effects?.some((fx) => fx.text.includes('萬破敵'))
        );
        const incomingIneMeteor =
          incomingDefId === 'ine_starbreaker' &&
          ((incomingEv.playedBy?.fighterId &&
            (latestBattleRef.current.fighters[incomingEv.playedBy.fighterId as FighterId]
              ?.ineMeteorRounds ?? 0) > 0) ||
            Boolean(incomingEv.room.battle?.logs?.[0]?.message?.includes('流星 8 倍爆發')));
        const incomingVaChaos =
          incomingDefId === 'va_chaos_transform' &&
          !incomingEv.room.battle?.logs?.[0]?.message?.includes('無法切換');
        const incomingVaOrder =
          incomingDefId === 'va_order_return' &&
          !incomingEv.room.battle?.logs?.[0]?.message?.includes('無法切換');
        if (
          incomingDefId === 'li_azure_silver_blade' ||
          incomingDefId === 'aki_edge_release' ||
          incomingDefId === 'aki_shiniten' ||
          incomingDefId === 'yuy_infinite_realm' ||
          incomingVaChaos ||
          incomingVaOrder ||
          incomingDefId === 'idy_miracle' ||
          incomingDefId === 'lus_moon_prayer' ||
          incomingDefId === 'celesa_beacon_fire' ||
          incomingDefId === 'nit_entomb' ||
          incomingDefId === 'sot_mountain' ||
          incomingDefId === 'luo_delusion' ||
          incomingDefId === 'author_rocking_horse' ||
          incomingDefId === 'dai_signal_flood' ||
          incomingDefId === 'kag_shunpo' ||
          incomingDefId === 'manas_forest_breeze' ||
          incomingDefId === 'cal_lucky_shot' ||
          incomingIneMeteor ||
          incomingWhiteShadow
        ) {
          return;
        }
      }
      setBattle(onlineCtx.room.battle);
    }
  }, [
    isOnline,
    onlineCtx?.room.phase,
    onlineCtx?.room.matchSeq,
    onlineCtx?.room.version,
    onlineCtx?.room.battle,
    onlineCtx?.lastBattleEvent,
  ]);

  useEffect(() => {
    const active = getCombatant(battle, battle.activeFighterId) ?? battle.fighters.left_0;
    setViewedCombatantByTeam((prev) => {
      const next = { ...prev };
      next[active.side] = active.id;

      (['left', 'right'] as const).forEach((side) => {
        if (side === active.side) return;
        const viewed = getCombatant(battle, next[side]);
        const primaryId: FighterId = side === 'left' ? 'left_0' : 'right_0';
        const deputyId: FighterId = side === 'left' ? 'left_1' : 'right_1';
        if (!viewed || (viewed.isSummon && !isFighterAlive(viewed))) {
          next[side] = isFighterAlive(battle.fighters[primaryId])
            ? primaryId
            : battle.format === '2v2' && isFighterAlive(battle.fighters[deputyId])
              ? deputyId
              : primaryId;
        } else if (battle.format === '2v2' && !viewed.isSummon && !isFighterAlive(viewed)) {
          next[side] = isFighterAlive(battle.fighters[primaryId])
            ? primaryId
            : isFighterAlive(battle.fighters[deputyId])
              ? deputyId
              : primaryId;
        }
      });

      return next;
    });
  }, [battle.activeFighterId, battle.fighters, battle.summons, battle.format]);

  const displayedHandTeamSide: PlayerSide =
    isOnline && onlineCtx
      ? onlineCtx.yourSide
      : rightMode === 'AI'
        ? 'left'
        : battle.activeSide;

  useEffect(() => {
    if (isIntroPending) return;
    const teamIds = getTeamFighterIds(displayedHandTeamSide, battle.format);
    const viewedCandidate = getCombatant(battle, viewedCombatantByTeam[displayedHandTeamSide]);
    const displayedFighter =
      viewedCandidate &&
      viewedCandidate.side === displayedHandTeamSide &&
      (!viewedCandidate.isSummon || isFighterAlive(viewedCandidate))
        ? viewedCandidate
        : battle.fighters[teamIds[0]];
    if (!displayedFighter) return;
    const uidsToMark = displayedFighter.hand.map((c) => c.uid);
    if (uidsToMark.length === 0) return;
    const timer = window.setTimeout(() => {
      uidsToMark.forEach((uid) => knownHandCardUidsRef.current.add(uid));
    }, 50);
    return () => window.clearTimeout(timer);
  }, [battle, displayedHandTeamSide, viewedCombatantByTeam, isIntroPending]);

  useEffect(() => {
    setIsDiscardMode(false);
    setDiscardSelectedUids([]);
  }, [battle.activeFighterId, battle.round, battle.turnSequence, battle.winner]);

  // Transition between fierce duel BGM and serene dojo ambiance when a match ends or rematches
  useEffect(() => {
    setBgmTheme(battle.winner ? 'select' : 'battle');
  }, [battle.winner]);

  // Trigger opening combat SFX & Round 1 Cold Moon field wash once per match/rematch (after intro confirmation)
  useEffect(() => {
    if (isIntroPending) return;
    const openingEvents = battle.openingAudioEvents;
    const matchKey = isOnline && onlineCtx
      ? `online_${onlineCtx.room.roomCode}_${onlineCtx.room.matchSeq}`
      : `local_${openingEvents?.[0]?.id ?? battle.logs[battle.logs.length - 1]?.id ?? 'init'}`;
    if (playedOpeningKeyRef.current === matchKey) return;
    playedOpeningKeyRef.current = matchKey;

    const r1ColdMoonLog = battle.logs.find(
      (entry) =>
        entry.round === 1 &&
        entry.message.includes('冷月長明') &&
        !entry.message.includes('無法觸發')
    );

    const timer = window.setTimeout(() => {
      if (openingEvents && openingEvents.length > 0) {
        dispatchCombatAudioEvents(openingEvents);
      }
      if (r1ColdMoonLog) {
        const msg = r1ColdMoonLog.message;
        const outcome: ColdMoonOutcome = msg.includes('屏障')
          ? 'shield'
          : msg.includes('降低速度') || msg.includes('減速上限')
            ? 'slow'
            : 'damage';
        const lush = getAllFighterIds(battle.format)
          .map((fid) => battle.fighters[fid])
          .find((f) => f?.charId === 'lushadela');
        const detail =
          outcome === 'damage'
            ? '敵方全體承受當前生命月輝斬擊'
            : outcome === 'slow'
              ? '敵方全體受寒輝傷並降速（滿限自癒）'
              : '我方全體獲月盾庇佑 · 護甲與屏障';
        const moonId = `cold_moon_r1_${Date.now()}`;
        if (coldMoonTimerRef.current !== null) {
          window.clearTimeout(coldMoonTimerRef.current);
        }
        playColdMoonJudgmentSound(outcome);
        setColdMoonOverlay({
          id: moonId,
          outcome,
          casterName: lush?.name ?? '露夏德菈',
          detail,
        });
        coldMoonTimerRef.current = window.setTimeout(() => {
          coldMoonTimerRef.current = null;
          setColdMoonOverlay((cur) => (cur?.id === moonId ? null : cur));
        }, scaleSpeedMs(1550));
      }
    }, scaleSpeedMs(180));
    return () => window.clearTimeout(timer);
  }, [
    isIntroPending,
    battle.openingAudioEvents,
    battle.logs,
    battle.format,
    battle.fighters,
    isOnline,
    onlineCtx?.room.roomCode,
    onlineCtx?.room.matchSeq,
    effectiveBattleSpeed,
    scaleSpeedMs,
  ]);

  useEffect(() => {
    return () => {
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
      }
      if (pendingTimerRef.current !== null) {
        window.clearTimeout(pendingTimerRef.current);
      }
      if (confirmBackTimerRef.current !== null) {
        window.clearTimeout(confirmBackTimerRef.current);
      }
      if (liChargeTimerRef.current !== null) {
        window.clearTimeout(liChargeTimerRef.current);
      }
      if (akatsukiEdgeTimerRef.current !== null) {
        window.clearTimeout(akatsukiEdgeTimerRef.current);
      }
      if (yuyuchenInfiniteTimerRef.current !== null) {
        window.clearTimeout(yuyuchenInfiniteTimerRef.current);
      }
      if (vaChaosTransformTimerRef.current !== null) {
        window.clearTimeout(vaChaosTransformTimerRef.current);
      }
      if (vaOrderReturnTimerRef.current !== null) {
        window.clearTimeout(vaOrderReturnTimerRef.current);
      }
      if (haileyUltTimerRef.current !== null) {
        window.clearTimeout(haileyUltTimerRef.current);
      }
      if (lushadelaPrayerTimerRef.current !== null) {
        window.clearTimeout(lushadelaPrayerTimerRef.current);
      }
      if (celesaBeaconTimerRef.current !== null) {
        window.clearTimeout(celesaBeaconTimerRef.current);
      }
      if (ineStarTimerRef.current !== null) {
        window.clearTimeout(ineStarTimerRef.current);
      }
      if (ailanDaylilyTimerRef.current !== null) {
        window.clearTimeout(ailanDaylilyTimerRef.current);
      }
      if (nitonaShenfengTimerRef.current !== null) {
        window.clearTimeout(nitonaShenfengTimerRef.current);
      }
      if (sotetsuMountainTimerRef.current !== null) {
        window.clearTimeout(sotetsuMountainTimerRef.current);
      }
      if (sotetsuQuakeTimerRef.current !== null) {
        window.clearTimeout(sotetsuQuakeTimerRef.current);
      }
      if (luoluoweiDelusionTimerRef.current !== null) {
        window.clearTimeout(luoluoweiDelusionTimerRef.current);
      }
      if (authorRockingHorseTimerRef.current !== null) {
        window.clearTimeout(authorRockingHorseTimerRef.current);
      }
      if (daioshukeFloodTimerRef.current !== null) {
        window.clearTimeout(daioshukeFloodTimerRef.current);
      }
      if (kagetsukiHellGateTimerRef.current !== null) {
        window.clearTimeout(kagetsukiHellGateTimerRef.current);
      }
      if (manasBreezeTimerRef.current !== null) {
        window.clearTimeout(manasBreezeTimerRef.current);
      }
      if (manasWindSweepTimerRef.current !== null) {
        window.clearTimeout(manasWindSweepTimerRef.current);
      }
      if (calawayLuckyTimerRef.current !== null) {
        window.clearTimeout(calawayLuckyTimerRef.current);
      }
      if (calawayLuckySparkleTimerRef.current !== null) {
        window.clearTimeout(calawayLuckySparkleTimerRef.current);
      }
      if (endaratFallTimerRef.current !== null) {
        window.clearTimeout(endaratFallTimerRef.current);
      }
      if (endaratGhostSweepTimerRef.current !== null) {
        window.clearTimeout(endaratGhostSweepTimerRef.current);
      }
      if (coldMoonTimerRef.current !== null) {
        window.clearTimeout(coldMoonTimerRef.current);
      }
      if (comboShakeTimerRef.current !== null) {
        window.clearTimeout(comboShakeTimerRef.current);
      }
      if (criticalHpShakeTimerRef.current !== null) {
        window.clearTimeout(criticalHpShakeTimerRef.current);
      }
      pendingLiUltimateRef.current = null;
      pendingAkatsukiEdgeRef.current = null;
      pendingYuyuchenInfiniteRef.current = null;
      pendingVaChaosTransformRef.current = null;
      pendingVaOrderReturnRef.current = null;
      pendingHaileyUltRef.current = null;
      pendingLushadelaPrayerRef.current = null;
      pendingCelesaBeaconRef.current = null;
      pendingIneStarRef.current = null;
      pendingNitonaShenfengRef.current = null;
      pendingSotetsuMountainRef.current = null;
      pendingLuoluoweiDelusionRef.current = null;
      pendingAuthorRockingHorseRef.current = null;
      pendingDaioshukeFloodRef.current = null;
      pendingKagetsukiHellGateRef.current = null;
      pendingManasBreezeRef.current = null;
      pendingCalawayLuckyRef.current = null;
      pendingEndaratFallRef.current = null;
      timersRef.current.forEach((id) => window.clearTimeout(id));
      clearQueuedCombatAudio();
      setCinematicAudioOverride(false);
    };
  }, []);

  // Preload character cinematic videos if present in this battle
  useEffect(() => {
    const fighterIds = getAllFighterIds(battle.format);
    const hasLi = fighterIds.some((fid) => battle.fighters[fid].charId === 'li');
    const hasAkatsuki = fighterIds.some((fid) => battle.fighters[fid].charId === 'akatsuki');
    const hasYuyuchen = fighterIds.some((fid) => battle.fighters[fid].charId === 'yuyuchen');
    const hasVivianAnastasia = fighterIds.some(
      (fid) => battle.fighters[fid].charId === 'vivian_anastasia'
    );
    const hasHailey = fighterIds.some((fid) => battle.fighters[fid].charId === 'idiyas');
    const hasLushadela = fighterIds.some((fid) => battle.fighters[fid].charId === 'lushadela');
    const hasCelesa = fighterIds.some((fid) => battle.fighters[fid].charId === 'celesa');
    const hasAilan = fighterIds.some((fid) => battle.fighters[fid].charId === 'ailan');
    const hasIne = fighterIds.some((fid) => battle.fighters[fid].charId === 'ine');
    const hasNitona = fighterIds.some((fid) => battle.fighters[fid].charId === 'nitona');
    const hasSotetsu = fighterIds.some((fid) => battle.fighters[fid].charId === 'sotetsu');
    const hasLuoluowei = fighterIds.some((fid) => battle.fighters[fid].charId === 'luoluowei');
    if (hasLi) {
      preloadLiUltimateAssets();
    }
    if (hasAkatsuki) {
      preloadAkatsukiEdgeAssets();
    }
    if (hasYuyuchen) {
      preloadYuyuchenUltimateAssets();
    }
    if (hasVivianAnastasia) {
      preloadVaChaosTransformAssets();
      preloadVaOrderReturnAssets();
    }
    if (hasHailey) {
      preloadHaileyUltimateAssets();
    }
    if (hasLushadela) {
      preloadLushadelaPrayerAssets();
    }
    if (hasCelesa) {
      preloadCelesaBeaconAssets();
    }
    if (hasAilan) {
      preloadAilanDaylilyAssets();
    }
    if (hasIne) {
      preloadIneStarbreakerAssets();
    }
    if (hasNitona) {
      preloadNitonaShenfengAssets();
    }
    if (hasSotetsu) {
      preloadSotetsuMountainAssets();
    }
    if (hasLuoluowei) {
      preloadLuoluoweiDelusionAssets();
    }
    const hasAuthor = fighterIds.some((fid) => battle.fighters[fid].charId === 'author');
    if (hasAuthor) {
      preloadAuthorRockingHorseAssets();
    }
    const hasDaioshuke = fighterIds.some((fid) => battle.fighters[fid].charId === 'daioshuke');
    if (hasDaioshuke) {
      preloadDaioshukeFloodAssets();
    }
    const hasKagetsuki = fighterIds.some((fid) => battle.fighters[fid].charId === 'kagetsuki');
    if (hasKagetsuki) {
      preloadKagetsukiHellGateAssets();
    }
    const hasManas = fighterIds.some((fid) => battle.fighters[fid].charId === 'manas');
    if (hasManas) {
      preloadManasBreezeAssets();
    }
    const hasCalaway = fighterIds.some((fid) => battle.fighters[fid].charId === 'calaway');
    if (hasCalaway) {
      preloadCalawayLuckyShotAssets();
    }
    const hasEndarat = fighterIds.some((fid) => battle.fighters[fid].charId === 'endarat');
    if (hasEndarat) {
      preloadEndaratFallAssets();
    }
  }, [battle.format, battle.fighters]);

  const startLiUltimateSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(12500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (liChargeTimerRef.current !== null) {
        window.clearTimeout(liChargeTimerRef.current);
        liChargeTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setLiUltimate(null);
      setIsLiWaterCurtainActive(true);
      const ultId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playLiSpiralChargeSound();
      setLiUltimateCharge({
        id: ultId,
        fighterId,
        side,
        playerName,
      });
      liChargeTimerRef.current = window.setTimeout(() => {
        liChargeTimerRef.current = null;
        setLiUltimateCharge((cur) => (cur?.id === ultId ? null : cur));
        setLiUltimate({
          id: ultId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startAkatsukiEdgeSequence = useCallback(
    (
      fighterId: FighterId,
      side: PlayerSide,
      playerName: string,
      cardUid: string,
      variant: AkatsukiCinematicVariant = 'edge'
    ) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (akatsukiEdgeTimerRef.current !== null) {
        window.clearTimeout(akatsukiEdgeTimerRef.current);
        akatsukiEdgeTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setAkatsukiEdgeOverlay(null);
      const edgeId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      if (variant === 'shiniten') {
        playAkatsukiShinitenDomainSound(false);
      } else {
        playAkatsukiEdgeChargeSound();
      }
      setAkatsukiEdgeCharge({
        id: edgeId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
        variant,
      });
      akatsukiEdgeTimerRef.current = window.setTimeout(() => {
        akatsukiEdgeTimerRef.current = null;
        setAkatsukiEdgeCharge((cur) => (cur?.id === edgeId ? null : cur));
        setAkatsukiEdgeOverlay({
          id: edgeId,
          side,
          playerName,
          variant,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startYuyuchenInfiniteSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (yuyuchenInfiniteTimerRef.current !== null) {
        window.clearTimeout(yuyuchenInfiniteTimerRef.current);
        yuyuchenInfiniteTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setYuyuchenInfiniteOverlay(null);
      const yuyId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playYuyuchenInfiniteChargeSound();
      setYuyuchenInfiniteCharge({
        id: yuyId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
      });
      yuyuchenInfiniteTimerRef.current = window.setTimeout(() => {
        yuyuchenInfiniteTimerRef.current = null;
        setYuyuchenInfiniteCharge((cur) => (cur?.id === yuyId ? null : cur));
        setYuyuchenInfiniteOverlay({
          id: yuyId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startVaChaosTransformSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (vaChaosTransformTimerRef.current !== null) {
        window.clearTimeout(vaChaosTransformTimerRef.current);
        vaChaosTransformTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setVaChaosTransformOverlay(null);
      const vaId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playVaChaosRadiantChargeSound();
      setVaChaosTransformCharge({
        id: vaId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
      });
      vaChaosTransformTimerRef.current = window.setTimeout(() => {
        vaChaosTransformTimerRef.current = null;
        setVaChaosTransformCharge((cur) => (cur?.id === vaId ? null : cur));
        setVaChaosTransformOverlay({
          id: vaId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startVaOrderReturnSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (vaOrderReturnTimerRef.current !== null) {
        window.clearTimeout(vaOrderReturnTimerRef.current);
        vaOrderReturnTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setVaOrderReturnOverlay(null);
      const vaOrdId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playVaOrderDarkChargeSound();
      setVaOrderReturnCharge({
        id: vaOrdId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
      });
      vaOrderReturnTimerRef.current = window.setTimeout(() => {
        vaOrderReturnTimerRef.current = null;
        setVaOrderReturnCharge((cur) => (cur?.id === vaOrdId ? null : cur));
        setVaOrderReturnOverlay({
          id: vaOrdId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const triggerColdMoonBannerFromEffects = useCallback(
    (effects: FloatingEffect[], stateRef?: BattleState) => {
      if (!effects || effects.length === 0) return;
      const hitFx = [...effects]
        .reverse()
        .find(
          (fx) =>
            fx.text.startsWith('冷月長明·輝斬') ||
            fx.text.startsWith('冷月長明·凝寒') ||
            fx.text.startsWith('冷月長明·柔護')
        );
      if (!hitFx) return;

      const outcome: ColdMoonOutcome = hitFx.text.startsWith('冷月長明·輝斬')
        ? 'damage'
        : hitFx.text.startsWith('冷月長明·凝寒')
          ? 'slow'
          : 'shield';

      const srcBattle = stateRef ?? latestBattleRef.current;
      const lush = getAllFighterIds(srcBattle.format)
        .map((fid) => srcBattle.fighters[fid])
        .find((f) => f?.charId === 'lushadela');

      const detail =
        outcome === 'damage'
          ? '生命高於 66% · 敵方全體承受當前生命月輝傷害'
          : outcome === 'slow'
            ? '生命 33%～66% · 敵方全體受創並附加緩速（滿限自癒）'
            : '生命低於 33% · 我方獲得月輝回復、護甲與屏障';

      const moonId = `cold_moon_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      if (coldMoonTimerRef.current !== null) {
        window.clearTimeout(coldMoonTimerRef.current);
      }
      playColdMoonJudgmentSound(outcome);
      setColdMoonOverlay({
        id: moonId,
        outcome,
        casterName: lush?.name ?? '露夏德菈',
        detail,
      });
      coldMoonTimerRef.current = window.setTimeout(() => {
        coldMoonTimerRef.current = null;
        setColdMoonOverlay((cur) => (cur?.id === moonId ? null : cur));
      }, scaleSpeedMs(1550));
    },
    [scaleSpeedMs]
  );

  const startHaileyUltSequence = useCallback(
    (
      fighterId: FighterId,
      side: PlayerSide,
      playerName: string,
      cardUid: string,
      targetIds: CombatantId[]
    ) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(15000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (haileyUltTimerRef.current !== null) {
        window.clearTimeout(haileyUltTimerRef.current);
        haileyUltTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setHaileyUltOverlay(null);
      setHaileyBeamStrike(null);
      const haileyId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playHaileyGoldenChargeSound();
      setHaileyUltCharge({
        id: haileyId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
        targetIds,
      });
      haileyUltTimerRef.current = window.setTimeout(() => {
        haileyUltTimerRef.current = null;
        setHaileyUltCharge((cur) => (cur?.id === haileyId ? null : cur));
        setHaileyUltOverlay({
          id: haileyId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startLushadelaPrayerSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (lushadelaPrayerTimerRef.current !== null) {
        window.clearTimeout(lushadelaPrayerTimerRef.current);
        lushadelaPrayerTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setLushadelaPrayerOverlay(null);
      const lushId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playLushadelaPrayerLinkSound();
      setLushadelaMoonLink({ id: lushId, side });
      setLushadelaPrayerCharge({
        id: lushId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
      });
      lushadelaPrayerTimerRef.current = window.setTimeout(() => {
        lushadelaPrayerTimerRef.current = null;
        setLushadelaMoonLink((cur) => (cur?.id === lushId ? null : cur));
        setLushadelaPrayerCharge((cur) => (cur?.id === lushId ? null : cur));
        setLushadelaPrayerOverlay({
          id: lushId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startCelesaBeaconSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (celesaBeaconTimerRef.current !== null) {
        window.clearTimeout(celesaBeaconTimerRef.current);
        celesaBeaconTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setCelesaBeaconOverlay(null);
      const beaconId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playCelesaCannonChargeSound();
      setCelesaBeaconCharge({
        id: beaconId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
      });
      celesaBeaconTimerRef.current = window.setTimeout(() => {
        celesaBeaconTimerRef.current = null;
        setCelesaBeaconCharge((cur) => (cur?.id === beaconId ? null : cur));
        setCelesaBeaconOverlay({
          id: beaconId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startIneStarbreakerSequence = useCallback(
    (
      fighterId: FighterId,
      side: PlayerSide,
      playerName: string,
      cardUid: string,
      targetId: CombatantId
    ) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(15000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (ineStarTimerRef.current !== null) {
        window.clearTimeout(ineStarTimerRef.current);
        ineStarTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setIneStarOverlay(null);
      setIneStarStrike(null);
      const ineId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playIneStarlightChargeSound();
      setIneStarCharge({
        id: ineId,
        fighterId,
        side,
        playerName,
        phase: 'charging',
        targetId,
      });
      ineStarTimerRef.current = window.setTimeout(() => {
        ineStarTimerRef.current = null;
        setIneStarCharge((cur) => (cur?.id === ineId ? null : cur));
        setIneStarOverlay({
          id: ineId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startAilanDaylilySequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, triggerKey: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (ailanDaylilyTimerRef.current !== null) {
        window.clearTimeout(ailanDaylilyTimerRef.current);
        ailanDaylilyTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setAilanDaylilyOverlay(null);
      setAilanWhiteLink(null);
      const daylilyId = `daylily_${triggerKey}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playAilanGhostGatherSound();
      setAilanDaylilyCharge({
        id: daylilyId,
        fighterId,
        side,
        playerName,
        phase: 'ghost',
        targetId: fighterId,
      });
      ailanDaylilyTimerRef.current = window.setTimeout(() => {
        ailanDaylilyTimerRef.current = null;
        setAilanDaylilyCharge((cur) => (cur?.id === daylilyId ? null : cur));
        setAilanDaylilyOverlay({
          id: daylilyId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startNitonaShenfengSequence = useCallback(
    (side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (nitonaShenfengTimerRef.current !== null) {
        window.clearTimeout(nitonaShenfengTimerRef.current);
        nitonaShenfengTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setNitonaShenfengOverlay(null);
      const shenfengId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playNitonaPyramidBuildSound();
      setNitonaShenfengPhase({
        id: shenfengId,
        side,
        playerName,
        phase: 'building',
      });
      nitonaShenfengTimerRef.current = window.setTimeout(() => {
        nitonaShenfengTimerRef.current = null;
        setNitonaShenfengPhase((cur) => (cur?.id === shenfengId ? null : cur));
        setNitonaShenfengOverlay({
          id: shenfengId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startSotetsuMountainSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (sotetsuMountainTimerRef.current !== null) {
        window.clearTimeout(sotetsuMountainTimerRef.current);
        sotetsuMountainTimerRef.current = null;
      }
      if (sotetsuQuakeTimerRef.current !== null) {
        window.clearTimeout(sotetsuQuakeTimerRef.current);
        sotetsuQuakeTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setSotetsuMountainOverlay(null);
      setSotetsuBattlefieldQuake(null);
      const sotetsuId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playSotetsuStormChargeSound();
      setSotetsuMountainCharge({
        id: sotetsuId,
        fighterId,
        side,
        playerName,
      });
      sotetsuMountainTimerRef.current = window.setTimeout(() => {
        sotetsuMountainTimerRef.current = null;
        setSotetsuMountainCharge((cur) => (cur?.id === sotetsuId ? null : cur));
        setSotetsuMountainOverlay({
          id: sotetsuId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const startLuoluoweiDelusionSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(14500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (luoluoweiDelusionTimerRef.current !== null) {
        window.clearTimeout(luoluoweiDelusionTimerRef.current);
        luoluoweiDelusionTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setLuoluoweiDelusionOverlay(null);
      const delusionId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playLuoluoweiInspirationSound();
      setLuoluoweiDelusionCharge({
        id: delusionId,
        fighterId,
        side,
        playerName,
        phase: 'flash',
      });
      luoluoweiDelusionTimerRef.current = window.setTimeout(() => {
        luoluoweiDelusionTimerRef.current = null;
        setLuoluoweiDelusionCharge((cur) => (cur?.id === delusionId ? null : cur));
        setLuoluoweiDelusionOverlay({
          id: delusionId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Author 「作者玩搖搖馬」 Stage 1 -> Stage 2: 1.5s joyful VFX around character -> rocking horse animation
  const startAuthorRockingHorseSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (authorRockingHorseTimerRef.current !== null) {
        window.clearTimeout(authorRockingHorseTimerRef.current);
        authorRockingHorseTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setAuthorRockingHorseOverlay(null);
      const rockingId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playAuthorJoyBurstSound();
      setAuthorRockingHorseCharge({
        id: rockingId,
        fighterId,
        side,
        playerName,
        phase: 'joyOut',
      });
      authorRockingHorseTimerRef.current = window.setTimeout(() => {
        authorRockingHorseTimerRef.current = null;
        setAuthorRockingHorseCharge((cur) => (cur?.id === rockingId ? null : cur));
        setAuthorRockingHorseOverlay({
          id: rockingId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Daioshuke 「洪流」 Stage 1 -> Stage 2: 1.5s electric surge around character -> Flood animation
  const startDaioshukeFloodSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16500);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (daioshukeFloodTimerRef.current !== null) {
        window.clearTimeout(daioshukeFloodTimerRef.current);
        daioshukeFloodTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setDaioshukeFloodOverlay(null);
      const floodId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playDaioshukeElectricChargeSound();
      setDaioshukeFloodCharge({
        id: floodId,
        fighterId,
        side,
        playerName,
        phase: 'electricOut',
      });
      daioshukeFloodTimerRef.current = window.setTimeout(() => {
        daioshukeFloodTimerRef.current = null;
        setDaioshukeFloodCharge((cur) => (cur?.id === floodId ? null : cur));
        setDaioshukeFloodOverlay({
          id: floodId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Kagetsuki 「地獄門」 Stage 1 -> Stage 2: 1.5s dark storm clouds around Kagetsuki -> Hell Gate animation
  const startKagetsukiHellGateSequence = useCallback(
    (
      fighterId: FighterId,
      side: PlayerSide,
      playerName: string,
      cardUid: string,
      targetId: CombatantId
    ) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (kagetsukiHellGateTimerRef.current !== null) {
        window.clearTimeout(kagetsukiHellGateTimerRef.current);
        kagetsukiHellGateTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setKagetsukiHellGateOverlay(null);
      const hellGateId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playKagetsukiHellGateCloudSound();
      setKagetsukiHellGateCharge({
        id: hellGateId,
        fighterId,
        side,
        playerName,
        phase: 'clouds',
        targetId,
      });
      kagetsukiHellGateTimerRef.current = window.setTimeout(() => {
        kagetsukiHellGateTimerRef.current = null;
        setKagetsukiHellGateCharge((cur) => (cur?.id === hellGateId ? null : cur));
        setKagetsukiHellGateOverlay({
          id: hellGateId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Manas 「森意徐風吹盡天涯」 Stage 1 -> Stage 2: 1.5s vibrant lush life VFX around Manas -> Wind of Life video
  const startManasBreezeSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (manasBreezeTimerRef.current !== null) {
        window.clearTimeout(manasBreezeTimerRef.current);
        manasBreezeTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setManasBreezeOverlay(null);
      const breezeId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playManasLushLifeChargeSound();
      setManasBreezeCharge({
        id: breezeId,
        fighterId,
        side,
        playerName,
      });
      manasBreezeTimerRef.current = window.setTimeout(() => {
        manasBreezeTimerRef.current = null;
        setManasBreezeCharge((cur) => (cur?.id === breezeId ? null : cur));
        setManasBreezeOverlay({
          id: breezeId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Calaway 「傳奇槍手的好運」 Stage 1 -> Stage 2: 1.5s galloping horse & desert dust around Calaway -> video
  const startCalawayLuckySequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (calawayLuckyTimerRef.current !== null) {
        window.clearTimeout(calawayLuckyTimerRef.current);
        calawayLuckyTimerRef.current = null;
      }
      if (calawayLuckySparkleTimerRef.current !== null) {
        window.clearTimeout(calawayLuckySparkleTimerRef.current);
        calawayLuckySparkleTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setCalawayLuckyOverlay(null);
      const luckyId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playCalawayGallopChargeSound();
      setCalawayLuckyCharge({
        id: luckyId,
        fighterId,
        side,
        playerName,
        phase: 'gallop',
      });
      calawayLuckyTimerRef.current = window.setTimeout(() => {
        calawayLuckyTimerRef.current = null;
        setCalawayLuckyCharge((cur) => (cur?.id === luckyId ? null : cur));
        setCalawayLuckyOverlay({
          id: luckyId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  // Endarat switch to Hell deck Stage 1 -> Stage 2: 1.5s blue ghost-fire aura around Endarat -> 「墮落」 video
  const startEndaratFallSequence = useCallback(
    (fighterId: FighterId, side: PlayerSide, playerName: string, cardUid: string) => {
      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      whiteShadowHoldUntilRef.current = Date.now() + scaleSpeedMs(16000);
      if (cutInTimersRef.current.left !== null) {
        window.clearTimeout(cutInTimersRef.current.left);
        cutInTimersRef.current.left = null;
      }
      if (cutInTimersRef.current.right !== null) {
        window.clearTimeout(cutInTimersRef.current.right);
        cutInTimersRef.current.right = null;
      }
      if (endaratFallTimerRef.current !== null) {
        window.clearTimeout(endaratFallTimerRef.current);
        endaratFallTimerRef.current = null;
      }
      setSideCutIns({ left: null, right: null });
      setEndaratFallOverlay(null);
      const fallId = `${cardUid}_${nextSeq}`;
      setCinematicAudioOverride(true);
      playEndaratGhostFireChargeSound();
      setEndaratFallCharge({
        id: fallId,
        fighterId,
        side,
        playerName,
      });
      endaratFallTimerRef.current = window.setTimeout(() => {
        endaratFallTimerRef.current = null;
        setEndaratFallCharge((cur) => (cur?.id === fallId ? null : cur));
        setEndaratFallOverlay({
          id: fallId,
          side,
          playerName,
        });
      }, scaleSpeedMs(1500));
    },
    [scaleSpeedMs]
  );

  const triggerBattleVisuals = useCallback(
    (
      nextState: BattleState,
      fighterId: CombatantId,
      targetId: CombatantId,
      playedCard: CardInstance | undefined,
      weigoBefore: number,
      effects: FloatingEffect[],
      soundHint: 'slash' | 'heavySlash' | 'parry' | 'buff' | 'ko',
      audioEvents?: CombatAudioEvent[],
      options?: { skipLiCinematic?: boolean }
    ) => {
      const actor = getCombatant(nextState, fighterId) ?? nextState.fighters.left_0;
      const side = actor.side;
      const fallbackEnemyId: FighterId = side === 'left' ? 'right_0' : 'left_0';
      const target = getCombatant(nextState, targetId) ?? nextState.fighters[fallbackEnemyId];

      animSeqRef.current += 1;
      const nextSeq = animSeqRef.current;
      setAnimSeq(nextSeq);

      const triggeredWhiteShadow = effects.some((fx) => fx.text.includes('萬破敵'));
      const isLiAzureUltimate = playedCard?.defId === 'li_azure_silver_blade';
      const isAkatsukiEdgeRelease =
        playedCard?.defId === 'aki_edge_release' || playedCard?.defId === 'aki_shiniten';
      const isYuyuchenInfinite = playedCard?.defId === 'yuy_infinite_realm';
      const isVaChaosTransform = playedCard?.defId === 'va_chaos_transform';
      const isVaOrderReturn = playedCard?.defId === 'va_order_return';
      const isHaileyUltSequenceCard =
        playedCard?.defId === 'idy_miracle' || triggeredWhiteShadow;
      const isLushadelaPrayer = playedCard?.defId === 'lus_moon_prayer';
      const isCelesaBeaconFire = playedCard?.defId === 'celesa_beacon_fire';
      const isIneStarbreakerCard = playedCard?.defId === 'ine_starbreaker';
      const isSotetsuMountainCard = playedCard?.defId === 'sot_mountain';
      const isLuoluoweiDelusionCard = playedCard?.defId === 'luo_delusion';
      const isAuthorRockingHorseCard = playedCard?.defId === 'author_rocking_horse';
      const isDaioshukeFloodCard = playedCard?.defId === 'dai_signal_flood';
      const isKagetsukiHellGateCard = playedCard?.defId === 'kag_shunpo';
      const isManasBreezeCard = playedCard?.defId === 'manas_forest_breeze';
      const isCalawayLuckyShotCard = playedCard?.defId === 'cal_lucky_shot';
      const triggeredEndaratDismount = effects.some((fx) => fx.text.includes('闇騎下馬'));
      const isEndaratFallCard = playedCard?.defId === 'end_fall' || triggeredEndaratDismount;

      triggerColdMoonBannerFromEffects(effects, nextState);

      if (isLiAzureUltimate && !options?.skipLiCinematic && !fighterId.startsWith('summon_')) {
        startLiUltimateSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      }
      if (triggeredWhiteShadow && !options?.skipLiCinematic) {
        const wsFx = effects.find((fx) => fx.text.includes('萬破敵'));
        const wsCasterId = (wsFx?.fighterId ?? fighterId) as FighterId;
        const wsCaster = nextState.fighters[wsCasterId];
        const wsEnemyIds = getOrderedTeamFighterIds(
          nextState,
          getEnemySide(wsCaster.side)
        ).filter((eid) => isFighterAlive(nextState.fighters[eid]));
        startHaileyUltSequence(
          wsCasterId,
          wsCaster.side,
          wsCaster.name,
          playedCard?.uid ?? 'white_shadow_auto',
          wsEnemyIds
        );
      }
      if (triggeredEndaratDismount && !options?.skipLiCinematic && playedCard?.defId !== 'end_fall') {
        const dismountFx = effects.find((fx) => fx.text.includes('闇騎下馬'));
        const endFighterId = (dismountFx?.fighterId ?? fighterId) as FighterId;
        const endFighter = nextState.fighters[endFighterId];
        if (endFighter) {
          startEndaratFallSequence(
            endFighterId,
            endFighter.side,
            endFighter.name,
            playedCard?.uid ?? `endarat_dismount_${nextSeq}`
          );
        }
      }

      if (
        playedCard &&
        !isLiAzureUltimate &&
        !triggeredWhiteShadow &&
        !(isAkatsukiEdgeRelease && options?.skipLiCinematic) &&
        !(isYuyuchenInfinite && options?.skipLiCinematic) &&
        !(isVaChaosTransform && options?.skipLiCinematic) &&
        !(isVaOrderReturn && options?.skipLiCinematic) &&
        !(isHaileyUltSequenceCard && options?.skipLiCinematic) &&
        !(isLushadelaPrayer && options?.skipLiCinematic) &&
        !(isCelesaBeaconFire && options?.skipLiCinematic) &&
        !(isIneStarbreakerCard && options?.skipLiCinematic) &&
        !(isSotetsuMountainCard && options?.skipLiCinematic) &&
        !(isLuoluoweiDelusionCard && options?.skipLiCinematic) &&
        !(isAuthorRockingHorseCard && options?.skipLiCinematic) &&
        !(isDaioshukeFloodCard && options?.skipLiCinematic) &&
        !(isKagetsukiHellGateCard && options?.skipLiCinematic) &&
        !(isManasBreezeCard && options?.skipLiCinematic) &&
        !(isCalawayLuckyShotCard && options?.skipLiCinematic) &&
        !(isEndaratFallCard && options?.skipLiCinematic)
      ) {
        let cutInSubtitle =
          playedCard.category === 'attack' || playedCard.category === 'ultimate'
            ? `目標 ${target.name} · ${playedCard.summary}`
            : playedCard.summary;
        if (playedCard.defId === 'aki_battou' && weigoBefore > 0) {
          const mult = Math.pow(2, weigoBefore);
          cutInSubtitle = `鎖定 ${target.name} · 威合 ${mult}× 一閃拔刀斬！`;
        }
        if (cutInTimersRef.current[side] !== null) {
          window.clearTimeout(cutInTimersRef.current[side]!);
        }
        const cutInId = `${playedCard.uid}_${nextSeq}`;
        const nextCutIn: ActiveCutIn = {
          id: cutInId,
          side,
          charId: actor.charId,
          stance: actor.stance,
          playerName: actor.name,
          portraitUrl: actor.portraitUrl,
          accentColor: actor.accentColor,
          card: playedCard,
          subtitle: cutInSubtitle,
        };
        setSideCutIns((prev) => ({ ...prev, [side]: nextCutIn }));
        const cutInDuration = scaleSpeedMs(playedCard.category === 'ultimate' ? 1450 : 1120);
        cutInTimersRef.current[side] = window.setTimeout(() => {
          setSideCutIns((prev) =>
            prev[side]?.id === cutInId ? { ...prev, [side]: null } : prev
          );
          cutInTimersRef.current[side] = null;
        }, cutInDuration);
      }

      let animType: FighterActionAnim = 'attack';
      if (playedCard) {
        if (
          playedCard.category === 'ultimate' ||
          soundHint === 'heavySlash' ||
          triggeredWhiteShadow
        ) {
          animType = 'heavyAttack';
        } else if (playedCard.category === 'defense') {
          animType = 'parry';
        } else if (playedCard.category === 'buff') {
          animType = 'buff';
        } else {
          animType = 'attack';
        }
      }
      if (
        !(isYuyuchenInfinite && options?.skipLiCinematic) &&
        !(isVaChaosTransform && options?.skipLiCinematic) &&
        !(isVaOrderReturn && options?.skipLiCinematic) &&
        !(isHaileyUltSequenceCard && options?.skipLiCinematic) &&
        !(isLushadelaPrayer && options?.skipLiCinematic) &&
        !(isCelesaBeaconFire && options?.skipLiCinematic) &&
        !(isIneStarbreakerCard && options?.skipLiCinematic) &&
        !(isSotetsuMountainCard && options?.skipLiCinematic) &&
        !(isLuoluoweiDelusionCard && options?.skipLiCinematic) &&
        !(isKagetsukiHellGateCard && options?.skipLiCinematic) &&
        !(isCalawayLuckyShotCard && options?.skipLiCinematic) &&
        !(isEndaratFallCard && options?.skipLiCinematic)
      ) {
        setActionAnim({ fighterId, type: animType, cardDefId: playedCard?.defId });
      }

      const nextHits: Record<string, { active: boolean; isParry: boolean }> = { ...EMPTY_HITS };
      const allCombatantIds: CombatantId[] = [
        ...getAllFighterIds(nextState.format),
        ...Object.keys(nextState.summons ?? {}).map((id) => id as CombatantId),
      ];

      allCombatantIds.forEach((cid) => {
        if (cid === fighterId) return;
        const hasDmg = effects.some(
          (fx) => fx.fighterId === cid && (fx.tone === 'damage' || fx.tone === 'trueDamage')
        );
        const hasParry = effects.some((fx) => fx.fighterId === cid && fx.tone === 'parry');
        if (hasDmg || hasParry) {
          nextHits[cid] = { active: true, isParry: !hasDmg && hasParry };
        }
      });
      setHitFighters(nextHits);

      scheduleTimeout(() => {
        setActionAnim(null);
        setHitFighters(EMPTY_HITS);
      }, scaleSpeedMs(540));

      if (effects.length > 0) {
        triggerCombatVfxFromEffects(effects, {
          attackerId: fighterId,
          targetMaxHp: target?.maxHp,
          isUltimateOrHeavy:
            playedCard?.category === 'ultimate' ||
            soundHint === 'heavySlash' ||
            triggeredWhiteShadow,
        });
        setFloatingEffects((prev) => [...prev, ...effects]);
        const fxIds = new Set(effects.map((e) => e.id));
        scheduleTimeout(() => {
          setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
        }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
      }

      const directDamageFxCount = effects.filter(
        (e) =>
          (e.tone === 'damage' || e.tone === 'trueDamage') &&
          !e.text.includes('流血') &&
          !e.text.includes('劇毒')
      ).length;
      const isComboCardDef =
        playedCard?.defId === 'kag_twin_slash' ||
        playedCard?.defId === 'aki_three_step' ||
        playedCard?.defId === 'cal_fire' ||
        playedCard?.defId === 'yuy_flash_strike' ||
        playedCard?.defId === 'aki_chasing_flash' ||
        playedCard?.defId === 'summon_mg_strafe' ||
        playedCard?.defId === 'summon_suppress_fire' ||
        playedCard?.defId === 'summon_t75_mg' ||
        ((playedCard?.defId === 'ine_thrust' ||
          playedCard?.defId === 'ine_uppercut' ||
          playedCard?.defId === 'ine_starbreaker') &&
          soundHint === 'heavySlash');
      const isComboActionTurn =
        nextState.actionsTotalThisTurn > 1 &&
        nextState.activeFighterId === fighterId &&
        nextState.actionsRemaining < nextState.actionsTotalThisTurn &&
        (soundHint === 'slash' || soundHint === 'heavySlash');
      const hasComboEffectLabel = effects.some(
        (e) =>
          e.text.includes('連擊') ||
          e.text.includes('追擊') ||
          e.text.includes('再動') ||
          e.text.includes('連射')
      );
      if (
        directDamageFxCount >= 2 ||
        (directDamageFxCount >= 1 && (isComboCardDef || isComboActionTurn || hasComboEffectLabel))
      ) {
        triggerComboShake();
      }

      if (
        isLiAzureUltimate ||
        ((isAkatsukiEdgeRelease ||
          isYuyuchenInfinite ||
          isVaChaosTransform ||
          isVaOrderReturn ||
          isHaileyUltSequenceCard ||
          isLushadelaPrayer ||
          isCelesaBeaconFire ||
          isIneStarbreakerCard ||
          isKagetsukiHellGateCard ||
          isCalawayLuckyShotCard ||
          isEndaratFallCard) &&
          options?.skipLiCinematic)
      ) {
        // Ultimate / transformation cinematic video already played or skipped; play impact/KO/victory SFX
        if (options?.skipLiCinematic) {
          if (audioEvents && audioEvents.length > 0) {
            dispatchCombatAudioEvents(audioEvents);
          } else if (soundHint === 'ko') {
            playGongSound();
          } else if (soundHint === 'heavySlash' || isLiAzureUltimate) {
            playSlashSound(true);
          } else if (soundHint === 'slash') {
            playSlashSound(false);
          } else if (soundHint === 'parry') {
            playParrySound();
          } else {
            playBuffSound();
          }
        }
      } else if (audioEvents && audioEvents.length > 0) {
        dispatchCombatAudioEvents(audioEvents);
      } else if (soundHint === 'ko') {
        playGongSound();
      } else if (soundHint === 'parry') {
        playParrySound();
      } else if (soundHint === 'heavySlash') {
        playSlashSound(true);
      } else if (soundHint === 'slash') {
        playSlashSound(false);
      } else {
        playBuffSound();
      }
    },
    [
      scheduleTimeout,
      scaleSpeedMs,
      startLiUltimateSequence,
      startHaileyUltSequence,
      startEndaratFallSequence,
      triggerCombatVfxFromEffects,
      triggerColdMoonBannerFromEffects,
      triggerComboShake,
    ]
  );

  // Calculate & apply 「清浪碧海斷銀刀」 damage and effects halfway through the falling water curtain VFX
  const resolvePendingLiUltimateAtHalfCurtain = useCallback(() => {
    const pending = pendingLiUltimateRef.current;
    pendingLiUltimateRef.current = null;
    if (!pending) return;

    if (pending.mode === 'local') {
      const currentBattle = latestBattleRef.current;
      if (currentBattle.winner) return;
      const outcome = playCard(
        currentBattle,
        pending.fighterId,
        pending.cardUid,
        pending.targetId
      );
      setBattle(outcome.nextState);
      triggerBattleVisuals(
        outcome.nextState,
        pending.fighterId,
        pending.targetId,
        pending.playedCard,
        pending.weigoBefore,
        outcome.effects,
        outcome.soundHint,
        outcome.audioEvents,
        { skipLiCinematic: true }
      );
      return;
    }

    setBattle(pending.nextState);
    triggerBattleVisuals(
      pending.nextState,
      pending.fighterId,
      pending.targetId,
      pending.playedCard,
      pending.weigoBefore,
      pending.effects,
      pending.soundHint,
      pending.audioEvents,
      { skipLiCinematic: true }
    );
  }, [triggerBattleVisuals]);

  // Complete water curtain clearing & release cinematic busy lock after the full curtain finishes
  const finishLiWaterCurtain = useCallback(() => {
    if (pendingLiUltimateRef.current) {
      resolvePendingLiUltimateAtHalfCurtain();
    }
    setIsLiWaterCurtainActive(false);
    whiteShadowHoldUntilRef.current = 0;
  }, [resolvePendingLiUltimateAtHalfCurtain]);

  // Resolve Akatsuki's 「鋒刃解放」 / 「心一合天」 after fullscreen animation ends and trigger Stage 3 VFX
  const handleAkatsukiEdgeVideoDone = useCallback(() => {
    const currentOverlay = akatsukiEdgeOverlay;
    setAkatsukiEdgeOverlay(null);

    const pending = pendingAkatsukiEdgeRef.current;
    pendingAkatsukiEdgeRef.current = null;

    if (!currentOverlay && !pending) return;

    const variant: AkatsukiCinematicVariant =
      currentOverlay?.variant ??
      (pending?.playedCard?.defId === 'aki_shiniten' ? 'shiniten' : 'edge');
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '曉';
    const edgeId = currentOverlay?.id ?? `aki_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (akatsukiEdgeTimerRef.current !== null) {
        window.clearTimeout(akatsukiEdgeTimerRef.current);
        akatsukiEdgeTimerRef.current = null;
      }
      if (variant === 'shiniten') {
        playAkatsukiShinitenDomainSound(true);
      } else {
        playAkatsukiEdgeConvergeSound();
      }
      setAkatsukiEdgeCharge({
        id: edgeId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
        variant,
      });
      const postDurationMs = scaleSpeedMs(variant === 'shiniten' ? 1150 : 950);
      akatsukiEdgeTimerRef.current = window.setTimeout(() => {
        akatsukiEdgeTimerRef.current = null;
        setAkatsukiEdgeCharge((cur) => (cur?.id === edgeId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, postDurationMs);
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [akatsukiEdgeOverlay, scaleSpeedMs, triggerBattleVisuals]);

  const handleYuyuchenInfiniteDone = useCallback(() => {
    const currentOverlay = yuyuchenInfiniteOverlay;
    setYuyuchenInfiniteOverlay(null);

    const pending = pendingYuyuchenInfiniteRef.current;
    pendingYuyuchenInfiniteRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '禹玉晨';
    const yuyId = currentOverlay?.id ?? `yuy_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (yuyuchenInfiniteTimerRef.current !== null) {
        window.clearTimeout(yuyuchenInfiniteTimerRef.current);
        yuyuchenInfiniteTimerRef.current = null;
      }
      playYuyuchenInfiniteConvergeSound();
      setYuyuchenInfiniteCharge({
        id: yuyId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
      });
      yuyuchenInfiniteTimerRef.current = window.setTimeout(() => {
        yuyuchenInfiniteTimerRef.current = null;
        setYuyuchenInfiniteCharge((cur) => (cur?.id === yuyId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(950));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [yuyuchenInfiniteOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly converge dark chaos aura inward onto Anastasia right as 「渾沌轉化」 video ends
  const handleVaChaosTransformVideoDone = useCallback(() => {
    const currentOverlay = vaChaosTransformOverlay;
    setVaChaosTransformOverlay(null);

    const pending = pendingVaChaosTransformRef.current;
    pendingVaChaosTransformRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? 'Vivian & Anastasia';
    const vaId = currentOverlay?.id ?? `va_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (vaChaosTransformTimerRef.current !== null) {
        window.clearTimeout(vaChaosTransformTimerRef.current);
        vaChaosTransformTimerRef.current = null;
      }
      playVaChaosDarkConvergeSound();
      setVaChaosTransformCharge({
        id: vaId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
      });
      vaChaosTransformTimerRef.current = window.setTimeout(() => {
        vaChaosTransformTimerRef.current = null;
        setVaChaosTransformCharge((cur) => (cur?.id === vaId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(950));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [vaChaosTransformOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly converge pure white order light inward onto Vivian right as 「秩序再臨」 video ends
  const handleVaOrderReturnVideoDone = useCallback(() => {
    const currentOverlay = vaOrderReturnOverlay;
    setVaOrderReturnOverlay(null);

    const pending = pendingVaOrderReturnRef.current;
    pendingVaOrderReturnRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? 'Vivian & Anastasia';
    const vaOrdId = currentOverlay?.id ?? `va_ord_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (vaOrderReturnTimerRef.current !== null) {
        window.clearTimeout(vaOrderReturnTimerRef.current);
        vaOrderReturnTimerRef.current = null;
      }
      playVaOrderWhiteConvergeSound();
      setVaOrderReturnCharge({
        id: vaOrdId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
      });
      vaOrderReturnTimerRef.current = window.setTimeout(() => {
        vaOrderReturnTimerRef.current = null;
        setVaOrderReturnCharge((cur) => (cur?.id === vaOrdId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(950));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [vaOrderReturnOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly shoot golden beam into enemies right when Hailey's video ends; compute damage at beam impact
  const handleHaileyUltVideoDone = useCallback(() => {
    const currentOverlay = haileyUltOverlay;
    setHaileyUltOverlay(null);

    const pending = pendingHaileyUltRef.current;
    pendingHaileyUltRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    const side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    const playerName = currentOverlay?.playerName ?? actorFound?.name ?? '海莉';
    const haileyId = currentOverlay?.id ?? `hailey_beam_${Date.now()}`;

    const enemySide = getEnemySide(side);
    const livingEnemyIds = getOrderedTeamFighterIds(currentBattle, enemySide).filter((eid) =>
      isFighterAlive(currentBattle.fighters[eid])
    );

    if (haileyUltTimerRef.current !== null) {
      window.clearTimeout(haileyUltTimerRef.current);
      haileyUltTimerRef.current = null;
    }

    // Immediate seamless golden beam strike (0ms gap after video ends)
    playHaileyGoldenBeamSound();
    setHaileyBeamStrike({ id: haileyId, side });
    if (fighterId) {
      setHaileyUltCharge({
        id: haileyId,
        fighterId,
        side,
        playerName,
        phase: 'beam',
        targetIds: livingEnemyIds,
      });
    }

    // Calculate damage & apply state right when the golden beam directly strikes enemy characters
    scheduleTimeout(() => {
      if (!pending) return;
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
      }
    }, scaleSpeedMs(170));

    haileyUltTimerRef.current = window.setTimeout(() => {
      haileyUltTimerRef.current = null;
      setHaileyUltCharge((cur) => (cur?.id === haileyId ? null : cur));
      setHaileyBeamStrike((cur) => (cur?.id === haileyId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(920));
  }, [haileyUltOverlay, scaleSpeedMs, scheduleTimeout, triggerBattleVisuals]);

  // Seamlessly converge moonlight back around Lushadela & activate ornate Moon Magic Circle when video ends
  const handleLushadelaPrayerVideoDone = useCallback(() => {
    const currentOverlay = lushadelaPrayerOverlay;
    setLushadelaPrayerOverlay(null);

    const pending = pendingLushadelaPrayerRef.current;
    pendingLushadelaPrayerRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '露夏德菈';
    const lushId = currentOverlay?.id ?? `lush_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (lushadelaPrayerTimerRef.current !== null) {
        window.clearTimeout(lushadelaPrayerTimerRef.current);
        lushadelaPrayerTimerRef.current = null;
      }
      playLushadelaPrayerConvergeSound();
      setLushadelaPrayerCharge({
        id: lushId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
      });
      lushadelaPrayerTimerRef.current = window.setTimeout(() => {
        lushadelaPrayerTimerRef.current = null;
        setLushadelaPrayerCharge((cur) => (cur?.id === lushId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(950));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [lushadelaPrayerOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly converge flames around Celesa after 「烽火連天」 video ends
  const handleCelesaBeaconVideoDone = useCallback(() => {
    const currentOverlay = celesaBeaconOverlay;
    setCelesaBeaconOverlay(null);

    const pending = pendingCelesaBeaconRef.current;
    pendingCelesaBeaconRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '瑟蕾莎';
    const beaconId = currentOverlay?.id ?? `celesa_conv_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (fighterId) {
      if (celesaBeaconTimerRef.current !== null) {
        window.clearTimeout(celesaBeaconTimerRef.current);
        celesaBeaconTimerRef.current = null;
      }
      playCelesaFlameConvergeSound();
      setCelesaBeaconCharge({
        id: beaconId,
        fighterId,
        side,
        playerName,
        phase: 'converging',
      });
      celesaBeaconTimerRef.current = window.setTimeout(() => {
        celesaBeaconTimerRef.current = null;
        setCelesaBeaconCharge((cur) => (cur?.id === beaconId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(950));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [celesaBeaconOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly shoot high-speed starlight at the played target right when Ine's video ends; apply damage at impact
  const handleIneStarbreakerVideoDone = useCallback(() => {
    const currentOverlay = ineStarOverlay;
    setIneStarOverlay(null);

    const pending = pendingIneStarRef.current;
    pendingIneStarRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    const side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    const playerName = currentOverlay?.playerName ?? actorFound?.name ?? '伊涅';
    const ineId = currentOverlay?.id ?? `ine_strike_${Date.now()}`;
    const fallbackEnemyId: FighterId = getEnemySide(side) === 'right' ? 'right_0' : 'left_0';
    const strikeTargetId: CombatantId = pending?.targetId ?? fallbackEnemyId;

    if (ineStarTimerRef.current !== null) {
      window.clearTimeout(ineStarTimerRef.current);
      ineStarTimerRef.current = null;
    }

    // Immediate seamless starlight projectile flight (0ms gap after video ends)
    playIneStarlightStrikeSound();
    setIneStarStrike({
      id: ineId,
      fighterId: pending?.fighterId ?? fighterId ?? (side === 'left' ? 'left_0' : 'right_0'),
      targetId: strikeTargetId,
      side,
    });
    if (fighterId) {
      setIneStarCharge({
        id: ineId,
        fighterId,
        side,
        playerName,
        phase: 'strike',
        targetId: strikeTargetId,
      });
    }

    // Apply damage & effects right as the starlight strikes the target
    scheduleTimeout(() => {
      if (!pending) return;
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
      }
    }, scaleSpeedMs(180));

    ineStarTimerRef.current = window.setTimeout(() => {
      ineStarTimerRef.current = null;
      setIneStarCharge((cur) => (cur?.id === ineId ? null : cur));
      setIneStarStrike((cur) => (cur?.id === ineId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(920));
  }, [ineStarOverlay, scaleSpeedMs, scheduleTimeout, triggerBattleVisuals]);

  // Seamlessly open the Daylily Imprisonment target selection modal right when the death video ends
  const handleAilanDaylilyVideoDone = useCallback(() => {
    setAilanDaylilyOverlay(null);
    setAilanDaylilyCharge(null);
    whiteShadowHoldUntilRef.current = 0;
  }, []);

  // Seamlessly scatter the golden pyramid into particles in all directions right as Nitona's 「神封」 video ends
  const handleNitonaShenfengVideoDone = useCallback(() => {
    const currentOverlay = nitonaShenfengOverlay;
    setNitonaShenfengOverlay(null);

    const pending = pendingNitonaShenfengRef.current;
    pendingNitonaShenfengRef.current = null;

    if (!currentOverlay && !pending) return;

    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '妮托娜';
    const shenfengId = currentOverlay?.id ?? `nit_disperse_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (nitonaShenfengTimerRef.current !== null) {
      window.clearTimeout(nitonaShenfengTimerRef.current);
      nitonaShenfengTimerRef.current = null;
    }
    playNitonaPyramidDisperseSound();
    setNitonaShenfengPhase({
      id: shenfengId,
      side,
      playerName,
      phase: 'dispersing',
    });
    nitonaShenfengTimerRef.current = window.setTimeout(() => {
      nitonaShenfengTimerRef.current = null;
      setNitonaShenfengPhase((cur) => (cur?.id === shenfengId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(950));
  }, [nitonaShenfengOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly trigger battlefield-wide seismic tremor right as Sotetsu's 「泰山壓頂」 video ends
  const handleSotetsuMountainVideoDone = useCallback(() => {
    const currentOverlay = sotetsuMountainOverlay;
    setSotetsuMountainOverlay(null);

    const pending = pendingSotetsuMountainRef.current;
    pendingSotetsuMountainRef.current = null;

    if (!currentOverlay && !pending) return;

    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '蒼鐵';
    const quakeId = currentOverlay?.id ?? `sot_quake_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (sotetsuQuakeTimerRef.current !== null) {
      window.clearTimeout(sotetsuQuakeTimerRef.current);
      sotetsuQuakeTimerRef.current = null;
    }
    playSotetsuEarthshakerSound();
    setSotetsuBattlefieldQuake({
      id: quakeId,
      side,
      playerName,
    });
    sotetsuQuakeTimerRef.current = window.setTimeout(() => {
      sotetsuQuakeTimerRef.current = null;
      setSotetsuBattlefieldQuake((cur) => (cur?.id === quakeId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(1060));
  }, [sotetsuMountainOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly trigger glowing halo rings encircling Luoluowei right as 「妄想成真」 video ends
  const handleLuoluoweiDelusionVideoDone = useCallback(() => {
    const currentOverlay = luoluoweiDelusionOverlay;
    setLuoluoweiDelusionOverlay(null);

    const pending = pendingLuoluoweiDelusionRef.current;
    pendingLuoluoweiDelusionRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '洛洛薇';
    const haloId = currentOverlay?.id ?? `luo_halo_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (luoluoweiDelusionTimerRef.current !== null) {
      window.clearTimeout(luoluoweiDelusionTimerRef.current);
      luoluoweiDelusionTimerRef.current = null;
    }
    playLuoluoweiHaloAuraSound();
    if (fighterId && !fighterId.startsWith('summon_')) {
      setLuoluoweiDelusionCharge({
        id: haloId,
        fighterId,
        side,
        playerName,
        phase: 'halo',
      });
      luoluoweiDelusionTimerRef.current = window.setTimeout(() => {
        luoluoweiDelusionTimerRef.current = null;
        setLuoluoweiDelusionCharge((cur) => (cur?.id === haloId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(1060));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [luoluoweiDelusionOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly trigger joyful particles converging into Author right as 「作者玩搖搖馬」 video ends
  const handleAuthorRockingHorseVideoDone = useCallback(() => {
    const currentOverlay = authorRockingHorseOverlay;
    setAuthorRockingHorseOverlay(null);

    const pending = pendingAuthorRockingHorseRef.current;
    pendingAuthorRockingHorseRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '作者';
    const convergeId = currentOverlay?.id ?? `author_joy_in_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (authorRockingHorseTimerRef.current !== null) {
      window.clearTimeout(authorRockingHorseTimerRef.current);
      authorRockingHorseTimerRef.current = null;
    }
    playAuthorJoyConvergeSound();
    if (fighterId && !fighterId.startsWith('summon_')) {
      setAuthorRockingHorseCharge({
        id: convergeId,
        fighterId,
        side,
        playerName,
        phase: 'joyIn',
      });
      authorRockingHorseTimerRef.current = window.setTimeout(() => {
        authorRockingHorseTimerRef.current = null;
        setAuthorRockingHorseCharge((cur) => (cur?.id === convergeId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(1060));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [authorRockingHorseOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly trigger electric current converging into Daioshuke right as 「洪流」 video ends
  const handleDaioshukeFloodVideoDone = useCallback(() => {
    const currentOverlay = daioshukeFloodOverlay;
    setDaioshukeFloodOverlay(null);

    const pending = pendingDaioshukeFloodRef.current;
    pendingDaioshukeFloodRef.current = null;

    if (!currentOverlay && !pending) return;

    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    let side: PlayerSide = currentOverlay?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? '戴奧修克';
    const convergeId = currentOverlay?.id ?? `dai_flood_in_${Date.now()}`;

    if (pending) {
      if (pending.mode === 'local') {
        const currentBattle = latestBattleRef.current;
        if (!currentBattle.winner) {
          const outcome = playCard(
            currentBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    if (daioshukeFloodTimerRef.current !== null) {
      window.clearTimeout(daioshukeFloodTimerRef.current);
      daioshukeFloodTimerRef.current = null;
    }
    playDaioshukeElectricConvergeSound();
    if (fighterId && !fighterId.startsWith('summon_')) {
      setDaioshukeFloodCharge({
        id: convergeId,
        fighterId,
        side,
        playerName,
        phase: 'electricIn',
      });
      daioshukeFloodTimerRef.current = window.setTimeout(() => {
        daioshukeFloodTimerRef.current = null;
        setDaioshukeFloodCharge((cur) => (cur?.id === convergeId ? null : cur));
        whiteShadowHoldUntilRef.current = 0;
      }, scaleSpeedMs(1060));
    } else {
      whiteShadowHoldUntilRef.current = 0;
    }
  }, [daioshukeFloodOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly trigger blood-burst explosion on the target right when Kagetsuki's 「地獄門」 video finishes
  const handleKagetsukiHellGateVideoDone = useCallback(() => {
    const currentOverlay = kagetsukiHellGateOverlay;
    setKagetsukiHellGateOverlay(null);

    const pending = pendingKagetsukiHellGateRef.current;
    pendingKagetsukiHellGateRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    const side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    const playerName = currentOverlay?.playerName ?? actorFound?.name ?? '影月';
    const hellGateId = currentOverlay?.id ?? `kag_blood_${Date.now()}`;
    const fallbackEnemyId: FighterId = getEnemySide(side) === 'right' ? 'right_0' : 'left_0';
    const burstTargetId: CombatantId = pending?.targetId ?? fallbackEnemyId;

    if (kagetsukiHellGateTimerRef.current !== null) {
      window.clearTimeout(kagetsukiHellGateTimerRef.current);
      kagetsukiHellGateTimerRef.current = null;
    }

    // Immediate seamless crimson blood-burst on the target (0ms gap after video ends)
    playKagetsukiHellGateBloodBurstSound();
    if (fighterId && !fighterId.startsWith('summon_')) {
      setKagetsukiHellGateCharge({
        id: hellGateId,
        fighterId,
        side,
        playerName,
        phase: 'bloodBurst',
        targetId: burstTargetId,
      });
    }

    if (pending) {
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
      }
    }

    kagetsukiHellGateTimerRef.current = window.setTimeout(() => {
      kagetsukiHellGateTimerRef.current = null;
      setKagetsukiHellGateCharge((cur) => (cur?.id === hellGateId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(920));
  }, [kagetsukiHellGateOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly sweep pale-green Wind of Life across the battlefield right when Manas's video ends
  const handleManasBreezeVideoDone = useCallback(() => {
    const currentOverlay = manasBreezeOverlay;
    setManasBreezeOverlay(null);

    const pending = pendingManasBreezeRef.current;
    pendingManasBreezeRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    let side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? actorFound?.name ?? '瑪娜絲';
    const breezeId = currentOverlay?.id ?? `manas_wind_${Date.now()}`;

    if (manasWindSweepTimerRef.current !== null) {
      window.clearTimeout(manasWindSweepTimerRef.current);
      manasWindSweepTimerRef.current = null;
    }

    if (pending) {
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    // Immediate seamless pale-green Wind of Life sweeping across the entire battlefield
    playManasLifeWindSweepSound();
    setManasLifeWindSweep({
      id: breezeId,
      side,
      playerName,
    });
    manasWindSweepTimerRef.current = window.setTimeout(() => {
      manasWindSweepTimerRef.current = null;
      setManasLifeWindSweep((cur) => (cur?.id === breezeId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(1180));
  }, [manasBreezeOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly shower golden lucky sparkles onto Calaway right when 「傳奇槍手的好運」 video ends
  const handleCalawayLuckyVideoDone = useCallback(() => {
    const currentOverlay = calawayLuckyOverlay;
    setCalawayLuckyOverlay(null);

    const pending = pendingCalawayLuckyRef.current;
    pendingCalawayLuckyRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    const side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    const playerName = currentOverlay?.playerName ?? actorFound?.name ?? '卡拉維';
    const luckyId = currentOverlay?.id ?? `cal_lucky_${Date.now()}`;

    if (calawayLuckySparkleTimerRef.current !== null) {
      window.clearTimeout(calawayLuckySparkleTimerRef.current);
      calawayLuckySparkleTimerRef.current = null;
    }

    // Immediate seamless golden light sparkles showering onto Calaway (0ms gap after video ends)
    playCalawayLuckySparklesSound();
    if (fighterId && !fighterId.startsWith('summon_')) {
      setCalawayLuckyCharge({
        id: luckyId,
        fighterId,
        side,
        playerName,
        phase: 'sparkles',
      });
    }

    if (pending) {
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
      }
    }

    calawayLuckySparkleTimerRef.current = window.setTimeout(() => {
      calawayLuckySparkleTimerRef.current = null;
      setCalawayLuckyCharge((cur) => (cur?.id === luckyId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(1150));
  }, [calawayLuckyOverlay, scaleSpeedMs, triggerBattleVisuals]);

  // Seamlessly sweep full-screen blue ghost-fire across the battlefield right when Endarat's 「墮落」 video ends
  const handleEndaratFallVideoDone = useCallback(() => {
    const currentOverlay = endaratFallOverlay;
    setEndaratFallOverlay(null);

    const pending = pendingEndaratFallRef.current;
    pendingEndaratFallRef.current = null;

    if (!currentOverlay && !pending) return;

    const currentBattle = latestBattleRef.current;
    const fighterId: FighterId | null = (pending?.fighterId as FighterId | undefined) ?? null;
    const actorFound = fighterId ? getCombatant(currentBattle, fighterId) : undefined;
    let side: PlayerSide = currentOverlay?.side ?? actorFound?.side ?? 'left';
    let playerName = currentOverlay?.playerName ?? actorFound?.name ?? '恩達拉特';
    const sweepId = currentOverlay?.id ?? `endarat_ghost_${Date.now()}`;

    if (endaratGhostSweepTimerRef.current !== null) {
      window.clearTimeout(endaratGhostSweepTimerRef.current);
      endaratGhostSweepTimerRef.current = null;
    }

    if (pending) {
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
          const actorAfter = getCombatant(outcome.nextState, pending.fighterId);
          if (actorAfter) {
            side = actorAfter.side;
            playerName = actorAfter.name;
          }
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
        const actorAfter = getCombatant(pending.nextState, pending.fighterId);
        if (actorAfter) {
          side = actorAfter.side;
          playerName = actorAfter.name;
        }
      }
    }

    // Immediate seamless blue ghost-fire sweeping across the entire screen (0ms gap after video ends)
    playEndaratGhostFireSweepSound();
    setEndaratGhostFireSweep({
      id: sweepId,
      side,
      playerName,
    });
    endaratGhostSweepTimerRef.current = window.setTimeout(() => {
      endaratGhostSweepTimerRef.current = null;
      setEndaratGhostFireSweep((cur) => (cur?.id === sweepId ? null : cur));
      whiteShadowHoldUntilRef.current = 0;
    }, scaleSpeedMs(1240));
  }, [endaratFallOverlay, scaleSpeedMs, triggerBattleVisuals]);

  const skipActiveAdventureCinematic = useCallback(() => {
    const clearTimerRef = (ref: React.MutableRefObject<number | null>) => {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    };

    clearTimerRef(liChargeTimerRef);
    clearTimerRef(akatsukiEdgeTimerRef);
    clearTimerRef(yuyuchenInfiniteTimerRef);
    clearTimerRef(vaChaosTransformTimerRef);
    clearTimerRef(vaOrderReturnTimerRef);
    clearTimerRef(haileyUltTimerRef);
    clearTimerRef(lushadelaPrayerTimerRef);
    clearTimerRef(celesaBeaconTimerRef);
    clearTimerRef(ineStarTimerRef);
    clearTimerRef(ailanDaylilyTimerRef);
    clearTimerRef(nitonaShenfengTimerRef);
    clearTimerRef(sotetsuMountainTimerRef);
    clearTimerRef(sotetsuQuakeTimerRef);
    clearTimerRef(luoluoweiDelusionTimerRef);
    clearTimerRef(authorRockingHorseTimerRef);
    clearTimerRef(daioshukeFloodTimerRef);
    clearTimerRef(kagetsukiHellGateTimerRef);
    clearTimerRef(manasBreezeTimerRef);
    clearTimerRef(manasWindSweepTimerRef);
    clearTimerRef(calawayLuckyTimerRef);
    clearTimerRef(calawayLuckySparkleTimerRef);
    clearTimerRef(endaratFallTimerRef);
    clearTimerRef(endaratGhostSweepTimerRef);

    setLiUltimateCharge(null);
    setLiUltimate(null);
    setWaterCurtainSeq(0);
    setIsLiWaterCurtainActive(false);
    setAkatsukiEdgeCharge(null);
    setAkatsukiEdgeOverlay(null);
    setYuyuchenInfiniteCharge(null);
    setYuyuchenInfiniteOverlay(null);
    setVaChaosTransformCharge(null);
    setVaChaosTransformOverlay(null);
    setVaOrderReturnCharge(null);
    setVaOrderReturnOverlay(null);
    setHaileyUltCharge(null);
    setHaileyUltOverlay(null);
    setHaileyBeamStrike(null);
    setLushadelaPrayerCharge(null);
    setLushadelaPrayerOverlay(null);
    setLushadelaMoonLink(null);
    setCelesaBeaconCharge(null);
    setCelesaBeaconOverlay(null);
    setIneStarCharge(null);
    setIneStarOverlay(null);
    setIneStarStrike(null);
    setAilanDaylilyCharge(null);
    setAilanDaylilyOverlay(null);
    setAilanWhiteLink(null);
    setNitonaShenfengPhase(null);
    setNitonaShenfengOverlay(null);
    setSotetsuMountainCharge(null);
    setSotetsuMountainOverlay(null);
    setSotetsuBattlefieldQuake(null);
    setLuoluoweiDelusionCharge(null);
    setLuoluoweiDelusionOverlay(null);
    setAuthorRockingHorseCharge(null);
    setAuthorRockingHorseOverlay(null);
    setDaioshukeFloodCharge(null);
    setDaioshukeFloodOverlay(null);
    setKagetsukiHellGateCharge(null);
    setKagetsukiHellGateOverlay(null);
    setManasBreezeCharge(null);
    setManasBreezeOverlay(null);
    setManasLifeWindSweep(null);
    setCalawayLuckyCharge(null);
    setCalawayLuckyOverlay(null);
    setEndaratFallCharge(null);
    setEndaratFallOverlay(null);
    setEndaratGhostFireSweep(null);
    whiteShadowHoldUntilRef.current = 0;
    clearQueuedCombatAudio();
    setCinematicAudioOverride(false);

    const resolvePendingRef = (ref: React.MutableRefObject<PendingCinematicResolution | null>) => {
      const pending = ref.current;
      ref.current = null;
      if (!pending) return;
      if (pending.mode === 'local') {
        const freshBattle = latestBattleRef.current;
        if (!freshBattle.winner) {
          const outcome = playCard(
            freshBattle,
            pending.fighterId,
            pending.cardUid,
            pending.targetId
          );
          setBattle(outcome.nextState);
          triggerBattleVisuals(
            outcome.nextState,
            pending.fighterId,
            pending.targetId,
            pending.playedCard,
            pending.weigoBefore,
            outcome.effects,
            outcome.soundHint,
            outcome.audioEvents,
            { skipLiCinematic: true }
          );
        }
      } else {
        setBattle(pending.nextState);
        triggerBattleVisuals(
          pending.nextState,
          pending.fighterId,
          pending.targetId,
          pending.playedCard,
          pending.weigoBefore,
          pending.effects,
          pending.soundHint,
          pending.audioEvents,
          { skipLiCinematic: true }
        );
      }
    };

    resolvePendingRef(pendingLiUltimateRef);
    resolvePendingRef(pendingAkatsukiEdgeRef);
    resolvePendingRef(pendingYuyuchenInfiniteRef);
    resolvePendingRef(pendingVaChaosTransformRef);
    resolvePendingRef(pendingVaOrderReturnRef);
    resolvePendingRef(pendingHaileyUltRef);
    resolvePendingRef(pendingLushadelaPrayerRef);
    resolvePendingRef(pendingCelesaBeaconRef);
    resolvePendingRef(pendingIneStarRef);
    resolvePendingRef(pendingNitonaShenfengRef);
    resolvePendingRef(pendingSotetsuMountainRef);
    resolvePendingRef(pendingLuoluoweiDelusionRef);
    resolvePendingRef(pendingAuthorRockingHorseRef);
    resolvePendingRef(pendingDaioshukeFloodRef);
    resolvePendingRef(pendingKagetsukiHellGateRef);
    resolvePendingRef(pendingManasBreezeRef);
    resolvePendingRef(pendingCalawayLuckyRef);
    resolvePendingRef(pendingEndaratFallRef);
  }, [triggerBattleVisuals]);

  const handleToggleAdventureSkipUltimates = useCallback(() => {
    setAdventureSkipUltimates((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADVENTURE_SKIP_ULTIMATES_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      if (next) {
        skipActiveAdventureCinematic();
      }
      return next;
    });
  }, [skipActiveAdventureCinematic]);

  // Clear pending card/swap lock if server reports an error
  useEffect(() => {
    if (isOnline && onlineCtx?.errorMsg) {
      clearPendingOnlineAction();
    }
  }, [isOnline, onlineCtx?.errorMsg, clearPendingOnlineAction]);

  // Trigger synchronized animations & SFX whenever server broadcasts a battle:event
  useEffect(() => {
    if (!isOnline || !onlineCtx?.lastBattleEvent) return;
    const ev = onlineCtx.lastBattleEvent;
    if (ev.seq === lastProcessedOnlineSeqRef.current) return;
    lastProcessedOnlineSeqRef.current = ev.seq;

    // Ignore stale events from a prior match, non-battle phase, or older room version
    if (
      ev.room.phase !== 'BATTLE' ||
      ev.room.matchSeq !== onlineCtx.room.matchSeq ||
      ev.room.version < onlineCtx.room.version
    ) {
      return;
    }

    clearPendingOnlineAction();

    if (ev.room.battle) {
      if (ev.playedBy?.card?.defId === 'li_azure_silver_blade') {
        const liActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingLiUltimateRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startLiUltimateSequence(
          ev.playedBy.fighterId as FighterId,
          liActor.side,
          liActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (
        ev.playedBy?.card?.defId === 'aki_edge_release' ||
        ev.playedBy?.card?.defId === 'aki_shiniten'
      ) {
        const akiActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        const akiVariant: AkatsukiCinematicVariant =
          ev.playedBy.card.defId === 'aki_shiniten' ? 'shiniten' : 'edge';
        pendingAkatsukiEdgeRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startAkatsukiEdgeSequence(
          ev.playedBy.fighterId as FighterId,
          akiActor.side,
          akiActor.name,
          ev.playedBy.card.uid,
          akiVariant
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'yuy_infinite_realm') {
        const yuyActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingYuyuchenInfiniteRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startYuyuchenInfiniteSequence(
          ev.playedBy.fighterId as FighterId,
          yuyActor.side,
          yuyActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (
        ev.playedBy?.card?.defId === 'va_chaos_transform' &&
        !ev.room.battle?.logs?.[0]?.message?.includes('無法切換')
      ) {
        const vaActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingVaChaosTransformRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startVaChaosTransformSequence(
          ev.playedBy.fighterId as FighterId,
          vaActor.side,
          vaActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (
        ev.playedBy?.card?.defId === 'va_order_return' &&
        !ev.room.battle?.logs?.[0]?.message?.includes('無法切換')
      ) {
        const vaOrdActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingVaOrderReturnRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startVaOrderReturnSequence(
          ev.playedBy.fighterId as FighterId,
          vaOrdActor.side,
          vaOrdActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      const evTriggeredWhiteShadow = ev.effects.some((fx) => fx.text.includes('萬破敵'));
      if (ev.playedBy?.card?.defId === 'idy_miracle' || (ev.playedBy && evTriggeredWhiteShadow)) {
        const haileyActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        const enemyIds = getOrderedTeamFighterIds(
          latestBattleRef.current,
          getEnemySide(haileyActor.side)
        ).filter((eid) => isFighterAlive(latestBattleRef.current.fighters[eid]));
        pendingHaileyUltRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startHaileyUltSequence(
          ev.playedBy.fighterId as FighterId,
          haileyActor.side,
          haileyActor.name,
          ev.playedBy.card.uid,
          enemyIds
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'lus_moon_prayer') {
        const lushActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingLushadelaPrayerRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startLushadelaPrayerSequence(
          ev.playedBy.fighterId as FighterId,
          lushActor.side,
          lushActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'celesa_beacon_fire') {
        const celesaActor = getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingCelesaBeaconRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startCelesaBeaconSequence(
          ev.playedBy.fighterId as FighterId,
          celesaActor.side,
          celesaActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'ine_starbreaker') {
        const hasMeteorOnline =
          (latestBattleRef.current.fighters[ev.playedBy.fighterId as FighterId]?.ineMeteorRounds ??
            0) > 0 || Boolean(ev.room.battle?.logs?.[0]?.message?.includes('流星 8 倍爆發'));
        if (hasMeteorOnline) {
          const ineActor =
            getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
          pendingIneStarRef.current = {
            mode: 'online',
            nextState: ev.room.battle,
            fighterId: ev.playedBy.fighterId,
            targetId: ev.playedBy.targetId,
            playedCard: ev.playedBy.card,
            weigoBefore: ev.playedBy.weigoBefore,
            effects: ev.effects,
            soundHint: ev.soundHint,
            audioEvents: ev.audioEvents,
          };
          startIneStarbreakerSequence(
            ev.playedBy.fighterId as FighterId,
            ineActor.side,
            ineActor.name,
            ev.playedBy.card.uid,
            ev.playedBy.targetId
          );
          return;
        }
      }

      if (ev.playedBy?.card?.defId === 'nit_entomb') {
        const nitActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingNitonaShenfengRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startNitonaShenfengSequence(nitActor.side, nitActor.name, ev.playedBy.card.uid);
        return;
      }

      if (ev.playedBy?.card?.defId === 'sot_mountain' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const sotActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingSotetsuMountainRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startSotetsuMountainSequence(
          ev.playedBy.fighterId as FighterId,
          sotActor.side,
          sotActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'luo_delusion' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const luoActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingLuoluoweiDelusionRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startLuoluoweiDelusionSequence(
          ev.playedBy.fighterId as FighterId,
          luoActor.side,
          luoActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'author_rocking_horse' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const authActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingAuthorRockingHorseRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startAuthorRockingHorseSequence(
          ev.playedBy.fighterId as FighterId,
          authActor.side,
          authActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'dai_signal_flood' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const daiActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingDaioshukeFloodRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startDaioshukeFloodSequence(
          ev.playedBy.fighterId as FighterId,
          daiActor.side,
          daiActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'kag_shunpo' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const kagActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingKagetsukiHellGateRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startKagetsukiHellGateSequence(
          ev.playedBy.fighterId as FighterId,
          kagActor.side,
          kagActor.name,
          ev.playedBy.card.uid,
          ev.playedBy.targetId
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'manas_forest_breeze' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const manasActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingManasBreezeRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startManasBreezeSequence(
          ev.playedBy.fighterId as FighterId,
          manasActor.side,
          manasActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'cal_lucky_shot' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const calActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingCalawayLuckyRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startCalawayLuckySequence(
          ev.playedBy.fighterId as FighterId,
          calActor.side,
          calActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      if (ev.playedBy?.card?.defId === 'end_fall' && !ev.playedBy.fighterId.startsWith('summon_')) {
        const endActor =
          getCombatant(ev.room.battle, ev.playedBy.fighterId) ?? ev.room.battle.fighters.left_0;
        pendingEndaratFallRef.current = {
          mode: 'online',
          nextState: ev.room.battle,
          fighterId: ev.playedBy.fighterId,
          targetId: ev.playedBy.targetId,
          playedCard: ev.playedBy.card,
          weigoBefore: ev.playedBy.weigoBefore,
          effects: ev.effects,
          soundHint: ev.soundHint,
          audioEvents: ev.audioEvents,
        };
        startEndaratFallSequence(
          ev.playedBy.fighterId as FighterId,
          endActor.side,
          endActor.name,
          ev.playedBy.card.uid
        );
        return;
      }

      setBattle(ev.room.battle);
      if (ev.playedBy) {
        triggerBattleVisuals(
          ev.room.battle,
          ev.playedBy.fighterId,
          ev.playedBy.targetId,
          ev.playedBy.card,
          ev.playedBy.weigoBefore,
          ev.effects,
          ev.soundHint,
          ev.audioEvents
        );
      } else {
        if (ev.effects.length > 0) {
          const imprisonFx = ev.effects.find((fx) => fx.text === '日光蘭禁錮 · 無法行動');
          if (imprisonFx) {
            const imprisonedFighter = getCombatant(ev.room.battle, imprisonFx.fighterId);
            const casterId = imprisonedFighter?.imprisonedByAilanId;
            if (casterId && !imprisonFx.fighterId.startsWith('summon_')) {
              const caster = ev.room.battle.fighters[casterId];
              const lockLinkId = `ailan_lock_online_${Date.now()}`;
              playAilanWhiteLightLinkSound();
              setAilanWhiteLink({
                id: lockLinkId,
                casterId,
                targetId: imprisonFx.fighterId as FighterId,
                casterSide: caster.side,
                targetSide: imprisonedFighter.side,
              });
              scheduleTimeout(() => {
                setAilanWhiteLink((cur) => (cur?.id === lockLinkId ? null : cur));
              }, 920);
            }
          }
          triggerColdMoonBannerFromEffects(ev.effects, ev.room.battle);
          triggerCombatVfxFromEffects(ev.effects);
          setFloatingEffects((prev) => [...prev, ...ev.effects]);
          const fxIds = new Set(ev.effects.map((e) => e.id));
          scheduleTimeout(() => {
            setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
          }, FLOATING_FX_DURATION_MS);
        }
        if (ev.audioEvents && ev.audioEvents.length > 0) {
          dispatchCombatAudioEvents(ev.audioEvents);
        } else {
          playBuffSound();
        }
      }
    }
  }, [
    isOnline,
    onlineCtx?.lastBattleEvent,
    onlineCtx?.room.matchSeq,
    onlineCtx?.room.version,
    clearPendingOnlineAction,
    scheduleTimeout,
    startLiUltimateSequence,
    startAkatsukiEdgeSequence,
    startYuyuchenInfiniteSequence,
    startHaileyUltSequence,
    startLushadelaPrayerSequence,
    startCelesaBeaconSequence,
    startIneStarbreakerSequence,
    startNitonaShenfengSequence,
    startSotetsuMountainSequence,
    startLuoluoweiDelusionSequence,
    startAuthorRockingHorseSequence,
    startDaioshukeFloodSequence,
    startKagetsukiHellGateSequence,
    startManasBreezeSequence,
    triggerBattleVisuals,
    triggerCombatVfxFromEffects,
    triggerColdMoonBannerFromEffects,
  ]);

  const battleSummaryReport = useMemo(() => {
    if (!battle.winner) return null;
    return analyzeBattleSummary(battle, matchMode, {
      isOnline,
      yourSide: onlineCtx?.yourSide,
      isAdventure: Boolean(adventureCtx),
    });
  }, [battle, matchMode, isOnline, onlineCtx?.yourSide, adventureCtx]);

  const summaryReportLogs = useMemo(() => {
    if (!battle.winner) return [];
    return [...battle.logs].reverse().map(classifyLogEntry);
  }, [battle.winner, battle.logs]);

  const importantSummaryLogs = useMemo(
    () => summaryReportLogs.filter((item) => item.isImportant),
    [summaryReportLogs]
  );

  const displayedSummaryLogs =
    summaryReportTab === 'all'
      ? summaryReportLogs
      : importantSummaryLogs.length > 0
        ? importantSummaryLogs
        : summaryReportLogs;

  const handleOnlineBackToSelect = useCallback(() => {
    if (!onlineCtx) return;
    setReturningToSelect(true);
    onlineCtx.onBackToSelect();
    scheduleTimeout(() => {
      setReturningToSelect(false);
    }, 2500);
  }, [onlineCtx, scheduleTimeout]);

  const handleSelectTarget = (
    teamSide: PlayerSide,
    targetId: CombatantId,
    battlefield: 'main' | 'negative' = 'main'
  ) => {
    if (isOnline && onlineCtx) {
      if (teamSide !== onlineCtx.yourSide) return;
      setBattle((prev) => selectTeamTarget(prev, teamSide, targetId, battlefield));
      onlineCtx.onSelectTarget(targetId, battlefield);
      return;
    }
    setBattle((prev) => selectTeamTarget(prev, teamSide, targetId, battlefield));
  };

  const handleSelectAllyTarget = (teamSide: PlayerSide, allyId: FighterId) => {
    if (isOnline && onlineCtx) {
      if (teamSide !== onlineCtx.yourSide) return;
      setBattle((prev) => selectTeamAllyTarget(prev, teamSide, allyId));
      onlineCtx.onSelectAllyTarget(allyId);
      return;
    }
    setBattle((prev) => selectTeamAllyTarget(prev, teamSide, allyId));
  };

  const pendingImprisonAilanId: FighterId | null =
    !battle.winner && (battle.ailanImprisonPendingQueue?.length ?? 0) > 0
      ? battle.ailanImprisonPendingQueue[0]
      : null;
  const pendingImprisonAilanFighter = pendingImprisonAilanId
    ? battle.fighters[pendingImprisonAilanId]
    : null;
  const isWaitingOnHumanImprison = Boolean(
    pendingImprisonAilanFighter &&
      (isOnline && onlineCtx
        ? pendingImprisonAilanFighter.side === onlineCtx.yourSide
        : pendingImprisonAilanFighter.side === 'left' || rightMode === 'HUMAN')
  );
  const isWaitingOnOpponentOnlineImprison = Boolean(
    pendingImprisonAilanFighter &&
      isOnline &&
      onlineCtx &&
      pendingImprisonAilanFighter.side !== onlineCtx.yourSide
  );
  const hasPendingImprison = (battle.ailanImprisonPendingQueue?.length ?? 0) > 0;
  const currentImprisonKey =
    pendingImprisonAilanId && !battle.winner
      ? `${pendingImprisonAilanId}_${battle.round}_${battle.turnSequence}`
      : null;
  const pendingImprisonNeedsCinematic = Boolean(
    currentImprisonKey &&
      !shouldAutoSkipAdventureCinematics &&
      playedImprisonKeyRef.current !== currentImprisonKey
  );

  // Trigger Ailan's 1.5s ghost gather -> Daylily Realm video when she next dies after playing「日光蘭之境」
  useEffect(() => {
    if (isIntroPending) return;
    if (!currentImprisonKey || !pendingImprisonAilanId || !pendingImprisonAilanFighter) return;
    if (playedImprisonKeyRef.current === currentImprisonKey) return;
    if (shouldAutoSkipAdventureCinematics) {
      playedImprisonKeyRef.current = currentImprisonKey;
      return;
    }
    if (isLiCinematicBusy) return;

    playedImprisonKeyRef.current = currentImprisonKey;
    startAilanDaylilySequence(
      pendingImprisonAilanId,
      pendingImprisonAilanFighter.side,
      pendingImprisonAilanFighter.name,
      currentImprisonKey
    );
  }, [
    isIntroPending,
    currentImprisonKey,
    pendingImprisonAilanId,
    pendingImprisonAilanFighter,
    shouldAutoSkipAdventureCinematics,
    isLiCinematicBusy,
    startAilanDaylilySequence,
  ]);

  useEffect(() => {
    if (!pendingImprisonAilanFighter) {
      setImprisonTargetId(null);
      return;
    }
    const enemySide = getEnemySide(pendingImprisonAilanFighter.side);
    const targetable = getTargetableTeamFighters(battle, enemySide);
    setImprisonTargetId((targetable[0]?.id as FighterId | undefined) ?? null);
  }, [pendingImprisonAilanId, battle.round]);

  const handleSubmitAilanImprison = (ailanId: FighterId, targetId: FighterId) => {
    if (battle.winner || battle.ailanImprisonPendingQueue?.[0] !== ailanId) return;
    const actor = battle.fighters[ailanId];
    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingSwap(true);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playBuffSound();
      onlineCtx.onSubmitAilanImprison(ailanId, targetId);
      return;
    }

    const outcome = submitAilanImprison(battle, ailanId, targetId);
    setBattle(outcome.nextState);
    const lockLinkId = `ailan_lock_${Date.now()}`;
    playAilanWhiteLightLinkSound();
    setAilanWhiteLink({
      id: lockLinkId,
      casterId: ailanId,
      targetId,
      casterSide: actor.side,
      targetSide: getEnemySide(actor.side),
    });
    scheduleTimeout(() => {
      setAilanWhiteLink((cur) => (cur?.id === lockLinkId ? null : cur));
    }, scaleSpeedMs(920));
    if (outcome.effects.length > 0) {
      triggerColdMoonBannerFromEffects(outcome.effects, outcome.nextState);
      triggerCombatVfxFromEffects(outcome.effects);
      setFloatingEffects((prev) => [...prev, ...outcome.effects]);
      const fxIds = new Set(outcome.effects.map((e) => e.id));
      scheduleTimeout(() => {
        setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
      }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
    }
    if (outcome.audioEvents.length > 0) {
      dispatchCombatAudioEvents(outcome.audioEvents);
    } else {
      playBuffSound();
    }
  };

  const pendingShulkId: FighterId | null =
    !battle.winner && !hasPendingImprison && battle.shulkVisionPendingQueue.length > 0
      ? battle.shulkVisionPendingQueue[0]
      : null;
  const pendingShulkFighter = pendingShulkId ? battle.fighters[pendingShulkId] : null;
  const isWaitingOnHumanVision = Boolean(
    pendingShulkFighter &&
      (isOnline && onlineCtx
        ? pendingShulkFighter.side === onlineCtx.yourSide
        : pendingShulkFighter.side === 'left' || rightMode === 'HUMAN')
  );
  const isWaitingOnOpponentOnlineVision = Boolean(
    pendingShulkFighter &&
      isOnline &&
      onlineCtx &&
      pendingShulkFighter.side !== onlineCtx.yourSide
  );

  useEffect(() => {
    if (!pendingShulkFighter) {
      setVisionTargetId(null);
      return;
    }
    const enemySide = getEnemySide(pendingShulkFighter.side);
    const livingEnemyFighters = getTargetableTeamFighters(battle, enemySide);
    const preferred = battle.selectedTargetByTeam[pendingShulkFighter.side];
    const defaultEnemyId =
      (livingEnemyFighters.find((e) => e.id === preferred)?.id as FighterId | undefined) ??
      (livingEnemyFighters[0]?.id as FighterId | undefined) ??
      null;
    const allowed = getAllowedShulkVisionTypes(pendingShulkFighter);
    setVisionTargetId(defaultEnemyId);
    setVisionTypeChoice(allowed[0] ?? 'attack');
  }, [pendingShulkId, battle.round]);

  const handleSubmitShulkVision = (
    shulkId: FighterId,
    targetId: FighterId,
    visionType: ShulkVisionType
  ) => {
    if (battle.winner || hasPendingImprison || battle.shulkVisionPendingQueue[0] !== shulkId) return;
    const actor = battle.fighters[shulkId];
    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingSwap(true);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playBuffSound();
      onlineCtx.onSubmitShulkVision(shulkId, targetId, visionType);
      return;
    }

    const outcome = submitShulkVision(battle, shulkId, targetId, visionType);
    setBattle(outcome.nextState);
    if (outcome.effects.length > 0) {
      triggerCombatVfxFromEffects(outcome.effects);
      setFloatingEffects((prev) => [...prev, ...outcome.effects]);
      const fxIds = new Set(outcome.effects.map((e) => e.id));
      scheduleTimeout(() => {
        setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
      }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
    }
    if (outcome.audioEvents.length > 0) {
      dispatchCombatAudioEvents(outcome.audioEvents);
    } else {
      playBuffSound();
    }
  };

  const handleSwapPositions = (fighterId: FighterId) => {
    if (isLiCinematicBusy || battle.winner || hasPendingImprison || battle.shulkVisionPendingQueue.length > 0 || battle.activeFighterId !== fighterId) return;
    if (!canSwapTeamPositions(battle, fighterId)) return;

    const actor = battle.fighters[fighterId];
    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingSwap(true);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playCardSound();
      onlineCtx.onSwapPositions(fighterId);
      return;
    }

    const outcome = swapTeamPositions(battle, fighterId);
    setBattle(outcome.nextState);
    if (outcome.effects.length > 0) {
      triggerCombatVfxFromEffects(outcome.effects);
      setFloatingEffects((prev) => [...prev, ...outcome.effects]);
      const fxIds = new Set(outcome.effects.map((e) => e.id));
      scheduleTimeout(() => {
        setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
      }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
    }
    if (outcome.audioEvents.length > 0) {
      dispatchCombatAudioEvents(outcome.audioEvents);
    } else {
      playBuffSound();
    }
  };

  const handlePassTurn = (fighterId: CombatantId) => {
    if (isLiCinematicBusy || battle.winner || hasPendingImprison || battle.shulkVisionPendingQueue.length > 0 || battle.activeFighterId !== fighterId) return;
    if (!canPassTurn(battle, fighterId)) return;

    const actor = getCombatant(battle, fighterId);
    if (!actor) return;
    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingSwap(true);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playCardSound();
      onlineCtx.onPassTurn(fighterId);
      return;
    }

    const outcome = passTurn(battle, fighterId);
    setBattle(outcome.nextState);
    if (outcome.effects.length > 0) {
      triggerColdMoonBannerFromEffects(outcome.effects, outcome.nextState);
      triggerCombatVfxFromEffects(outcome.effects);
      setFloatingEffects((prev) => [...prev, ...outcome.effects]);
      const fxIds = new Set(outcome.effects.map((e) => e.id));
      scheduleTimeout(() => {
        setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
      }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
    }
    if (outcome.audioEvents.length > 0) {
      dispatchCombatAudioEvents(outcome.audioEvents);
    } else {
      playBuffSound();
    }
  };

  const handleDiscardCards = (fighterId: CombatantId, cardUids: string[]) => {
    if (isLiCinematicBusy || battle.winner || hasPendingImprison || battle.shulkVisionPendingQueue.length > 0 || battle.activeFighterId !== fighterId) return;
    const uniqueUids = Array.from(new Set(cardUids));
    if (uniqueUids.length === 0) return;
    if (!canDiscardCards(battle, fighterId, uniqueUids)) return;

    setIsDiscardMode(false);
    setDiscardSelectedUids([]);
    const actor = getCombatant(battle, fighterId);
    if (!actor) return;
    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingCardUid(uniqueUids[0]);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playCardSound();
      onlineCtx.onDiscardCard(fighterId, uniqueUids);
      return;
    }

    const outcome = discardCards(battle, fighterId, uniqueUids);
    setBattle(outcome.nextState);
    animSeqRef.current += 1;
    setAnimSeq(animSeqRef.current);
    setActionAnim({ fighterId, type: 'discard' });
    scheduleTimeout(() => {
      setActionAnim((cur) => (cur?.fighterId === fighterId && cur.type === 'discard' ? null : cur));
    }, scaleSpeedMs(460));
    if (outcome.effects.length > 0) {
      triggerColdMoonBannerFromEffects(outcome.effects, outcome.nextState);
      triggerCombatVfxFromEffects(outcome.effects);
      setFloatingEffects((prev) => [...prev, ...outcome.effects]);
      const fxIds = new Set(outcome.effects.map((e) => e.id));
      scheduleTimeout(() => {
        setFloatingEffects((prev) => prev.filter((e) => !fxIds.has(e.id)));
      }, scaleSpeedMs(FLOATING_FX_DURATION_MS));
    }
    if (outcome.audioEvents.length > 0) {
      dispatchCombatAudioEvents(outcome.audioEvents);
    } else {
      playCardSound();
    }
  };

  const executePlay = (
    fighterId: CombatantId,
    cardUid: string,
    explicitTargetId?: CombatantId,
    guessedDefId?: LuoGuessDefId,
    burialSealCount?: number,
    capacitorChoice?: CapacitorChoice
  ) => {
    if (
      isLiCinematicBusy ||
      battle.winner ||
      hasPendingImprison ||
      battle.shulkVisionPendingQueue.length > 0 ||
      battle.activeFighterId !== fighterId ||
      isKagetsukiMoonlessBlocked(battle, fighterId)
    ) {
      return;
    }

    const actor = getCombatant(battle, fighterId);
    if (!actor) return;
    const side = actor.side;
    const playedCard = actor.hand.find((c) => c.uid === cardUid);
    if (!playedCard) return;
    if (isCardBlockedByPyramid(playedCard)) return;

    const isHumanActor = isOnline
      ? Boolean(onlineCtx && actor.side === onlineCtx.yourSide)
      : matchMode === 'HUMAN' || actor.side === 'left';

    if (
      !actor.isSummon &&
      actor.charId === 'luoluowei' &&
      playedCard.defId !== 'luo_delusion' &&
      !guessedDefId &&
      isHumanActor
    ) {
      setLuoGuessModalCard({ fighterId, cardUid });
      return;
    }

    let resolvedBurialSealCount = burialSealCount;
    if (playedCard.defId === 'nit_ghost_burial' && typeof resolvedBurialSealCount !== 'number') {
      const livingMate =
        battle.format === '2v2'
          ? getTeamFighterIds(side, battle.format)
              .map((fid) => battle.fighters[fid])
              .find((m) => m.id !== actor.id && isFighterAlive(m))
          : undefined;
      const unsealedMateCards = livingMate
        ? livingMate.hand.filter((c) => !isCardPyramidSealed(c)).length
        : 0;
      if (isHumanActor && livingMate && unsealedMateCards > 0) {
        setNitBurialModalCard({ fighterId, cardUid });
        return;
      }
      resolvedBurialSealCount = 0;
    }

    const resolvedCapacitorChoice = capacitorChoice;

    const isAllySupport = Boolean(playedCard && isAllySupportCardDef(playedCard.defId));
    const actorIsAnastasiaFront = isAnastasiaFrontMode(actor);
    const isAnastasiaNegTarget =
      actorIsAnastasiaFront &&
      !isAllySupport &&
      isEnemyTargetingCardDef(playedCard.defId) &&
      Boolean(battle.negativeFighters);
    const targetBattlefield: 'main' | 'negative' | undefined = isAnastasiaNegTarget
      ? 'negative'
      : undefined;
    const resolvedTargetId: CombatantId = isAllySupport
      ? getDefaultAllyTargetId(
          battle,
          side,
          (explicitTargetId && !explicitTargetId.startsWith('summon_')
            ? (explicitTargetId as FighterId)
            : battle.selectedAllyTargetByTeam[side]),
          fighterId as FighterId
        )
      : isAnastasiaNegTarget
        ? getDefaultNegativeTargetId(
            battle,
            side,
            explicitTargetId ?? battle.selectedNegativeTargetByTeam?.[side]
          )
        : getDefaultTargetId(
            battle,
            side,
            explicitTargetId ?? battle.selectedTargetByTeam[side],
            true
          );

    if (isHumanActor && playedCard?.category === 'ultimate') {
      const { newlyUnlocked } = recordUltimateCast();
      enqueueUnlockedAchievements(newlyUnlocked);
    }

    if (isOnline && onlineCtx) {
      if (actor.side !== onlineCtx.yourSide) return;
      if (pendingCardUid || pendingSwap) return;
      setPendingCardUid(cardUid);
      if (pendingTimerRef.current !== null) window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = window.setTimeout(clearPendingOnlineAction, 2200);
      playCardSound();
      onlineCtx.onPlayCard(
        fighterId,
        cardUid,
        resolvedTargetId,
        guessedDefId,
        resolvedBurialSealCount,
        resolvedCapacitorChoice,
        targetBattlefield
      );
      return;
    }

    const weigoBefore = actor.weigoStacks;

    // Defer 「清浪碧海斷銀刀」 damage & effect calculation until halfway through the falling water curtain VFX
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'li_azure_silver_blade') {
      pendingLiUltimateRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startLiUltimateSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Akatsuki's 「鋒刃解放」 / 「心一合天」 3-stage sequence: 1.5s blade light -> animation -> convergence
    if (
      !shouldAutoSkipAdventureCinematics &&
      (playedCard?.defId === 'aki_edge_release' || playedCard?.defId === 'aki_shiniten')
    ) {
      const akiVariant: AkatsukiCinematicVariant =
        playedCard.defId === 'aki_shiniten' ? 'shiniten' : 'edge';
      pendingAkatsukiEdgeRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startAkatsukiEdgeSequence(fighterId as FighterId, side, actor.name, playedCard.uid, akiVariant);
      return;
    }

    // Play Yuyuchen's 「無境-時空次元」 3-stage sequence: 1.5s rainbow beams -> video -> white convergence
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'yuy_infinite_realm') {
      pendingYuyuchenInfiniteRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startYuyuchenInfiniteSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Vivian's 「渾沌轉化」 3-stage sequence: 1.5s white radiating light -> video -> dark chaos convergence
    if (
      !shouldAutoSkipAdventureCinematics &&
      playedCard?.defId === 'va_chaos_transform' &&
      !actor.isSummon &&
      actor.charId === 'vivian_anastasia' &&
      actor.twinMode !== 'anastasia' &&
      (actor.anastasiaHp ?? 0) > 0
    ) {
      pendingVaChaosTransformRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startVaChaosTransformSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Anastasia's 「秩序再臨」 3-stage sequence: 1.5s dark chaos radiating aura -> video -> white light convergence
    if (
      !shouldAutoSkipAdventureCinematics &&
      playedCard?.defId === 'va_order_return' &&
      !actor.isSummon &&
      actor.charId === 'vivian_anastasia' &&
      actor.twinMode === 'anastasia' &&
      (actor.vivianHp ?? 0) > 0
    ) {
      pendingVaOrderReturnRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startVaOrderReturnSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Hailey's 「白影流光萬破敵」 3-stage sequence: 1.5s gold light gather -> video -> golden beam impact (calc dmg on strike)
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'idy_miracle') {
      const enemyIds = getOrderedTeamFighterIds(battle, getEnemySide(side)).filter((eid) =>
        isFighterAlive(battle.fighters[eid])
      );
      pendingHaileyUltRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startHaileyUltSequence(fighterId as FighterId, side, actor.name, playedCard.uid, enemyIds);
      return;
    }

    // Play Lushadela's 「月神，吾向您祈求」 3-stage sequence: 1.5s overhead moon circle link -> video -> silver convergence
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'lus_moon_prayer') {
      pendingLushadelaPrayerRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startLushadelaPrayerSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Celesa's 「烽火連天」 3-stage sequence: 1.5s cannonfire -> video -> flame convergence
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'celesa_beacon_fire') {
      pendingCelesaBeaconRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startCelesaBeaconSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Ine's 「碎星」 conditional 3-stage sequence ONLY when Ine has 「流星」
    if (
      !shouldAutoSkipAdventureCinematics &&
      playedCard?.defId === 'ine_starbreaker' &&
      (actor.ineMeteorRounds ?? 0) > 0
    ) {
      pendingIneStarRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startIneStarbreakerSequence(
        fighterId as FighterId,
        side,
        actor.name,
        playedCard.uid,
        resolvedTargetId
      );
      return;
    }

    // Play Nitona's 「神封」 3-stage sequence: 1.5s rotating golden pyramid build -> video -> omnidirectional golden dispersion
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'nit_entomb') {
      pendingNitonaShenfengRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startNitonaShenfengSequence(side, actor.name, playedCard.uid);
      return;
    }

    // Play Sotetsu's 「泰山壓頂」 3-stage sequence: 1.5s swirling storm charge -> video -> seamless battlefield seismic quake
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'sot_mountain' && !actor.isSummon) {
      pendingSotetsuMountainRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startSotetsuMountainSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Luoluowei's 「妄想成真」 3-stage sequence: 1.5s 靈光一閃 -> video -> seamless halo rings around character
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'luo_delusion' && !actor.isSummon) {
      pendingLuoluoweiDelusionRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startLuoluoweiDelusionSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Author's 「作者玩搖搖馬」 3-stage sequence: 1.5s joyful VFX -> video -> seamless joyful VFX converging into character
    if (
      !shouldAutoSkipAdventureCinematics &&
      playedCard?.defId === 'author_rocking_horse' &&
      !actor.isSummon
    ) {
      pendingAuthorRockingHorseRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startAuthorRockingHorseSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Daioshuke's 「洪流」 3-stage sequence: 1.5s electric surge -> video -> seamless electric convergence into character
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'dai_signal_flood' && !actor.isSummon) {
      pendingDaioshukeFloodRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startDaioshukeFloodSequence(fighterId as FighterId, side, actor.name, playedCard.uid);
      return;
    }

    // Play Kagetsuki's 「地獄門」 3-stage sequence: 1.5s dark clouds around Kagetsuki -> video -> seamless blood burst on target
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'kag_shunpo' && !actor.isSummon) {
      pendingKagetsukiHellGateRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startKagetsukiHellGateSequence(
        fighterId as FighterId,
        side,
        actor.name,
        playedCard.uid,
        resolvedTargetId
      );
      return;
    }

    // Play Manas's 「森意徐風吹盡天涯」 3-stage sequence: 1.5s vibrant lush life VFX around Manas -> video -> pale-green Wind of Life sweeping battlefield
    if (
      !shouldAutoSkipAdventureCinematics &&
      playedCard?.defId === 'manas_forest_breeze' &&
      !actor.isSummon
    ) {
      pendingManasBreezeRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startManasBreezeSequence(
        fighterId as FighterId,
        side,
        actor.name,
        playedCard.uid
      );
      return;
    }

    // Play Calaway's 「傳奇槍手的好運」 3-stage sequence: 1.5s galloping horse & dust rush -> video -> golden sparkles on Calaway
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'cal_lucky_shot' && !actor.isSummon) {
      pendingCalawayLuckyRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startCalawayLuckySequence(
        fighterId as FighterId,
        side,
        actor.name,
        playedCard.uid
      );
      return;
    }

    // Play Endarat's 「墮落」 (switch to Hell deck) 3-stage sequence: 1.5s blue ghost-fire aura -> video -> full-screen ghost-fire sweep
    if (!shouldAutoSkipAdventureCinematics && playedCard?.defId === 'end_fall' && !actor.isSummon) {
      pendingEndaratFallRef.current = {
        mode: 'local',
        fighterId,
        cardUid,
        targetId: resolvedTargetId,
        playedCard,
        weigoBefore,
      };
      startEndaratFallSequence(
        fighterId as FighterId,
        side,
        actor.name,
        playedCard.uid
      );
      return;
    }

    const outcome = playCard(
      battle,
      fighterId,
      cardUid,
      resolvedTargetId,
      guessedDefId,
      resolvedBurialSealCount,
      resolvedCapacitorChoice,
      targetBattlefield
    );
    const visualCard = outcome.nextState.lastPlayed?.card ?? playedCard;

    setBattle(outcome.nextState);
    triggerBattleVisuals(
      outcome.nextState,
      fighterId,
      resolvedTargetId,
      visualCard,
      weigoBefore,
      outcome.effects,
      outcome.soundHint,
      outcome.audioEvents,
      shouldAutoSkipAdventureCinematics ? { skipLiCinematic: true } : undefined
    );
  };

  // Turn action timer (計時秒): 15s per action turn when enabled; auto-discards 1 random card (or passes if empty/blocked) on expiry
  const battleDifficulty = battle.difficulty ?? 'normal';
  const turnTimerEnabled = battle.turnTimerEnabled !== false;
  const turnTimerKey = `${battle.round}|${battle.activeFighterId}|${battle.actionsRemaining}|${battle.turnSequence}|${battle.interruptedTurnContext ? 'karma' : 'normal'}|${battle.winner ?? ''}`;
  const isTurnTimerPaused = Boolean(
    !turnTimerEnabled ||
      isIntroPending ||
      battle.winner ||
      isLiCinematicBusy ||
      pendingImprisonNeedsCinematic ||
      hasPendingImprison ||
      battle.shulkVisionPendingQueue.length > 0
  );

  useEffect(() => {
    setTurnSecondsLeft(TURN_ACTION_LIMIT_SECONDS);
  }, [turnTimerKey, turnTimerEnabled]);

  useEffect(() => {
    if (isTurnTimerPaused || turnSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setTurnSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isTurnTimerPaused, turnSecondsLeft > 0]);

  useEffect(() => {
    if (isTurnTimerPaused || turnSecondsLeft > 0) return;
    const controlsActiveTurn = isOnline
      ? Boolean(onlineCtx && onlineCtx.yourSide === battle.activeSide)
      : matchMode === 'HUMAN' || battle.activeSide === 'left';
    if (!controlsActiveTurn) return;
    if (pendingCardUid || pendingSwap) return;

    const actor = getCombatant(battle, battle.activeFighterId);
    if (!actor) return;

    setLuoGuessModalCard(null);
    setNitBurialModalCard(null);
    setIsDiscardMode(false);
    setDiscardSelectedUids([]);

    const discardableCards = actor.hand.filter((c) => !isCardPyramidSealed(c));
    if (
      discardableCards.length > 0 &&
      !isKagetsukiMoonlessBlocked(battle, actor.id) &&
      canDiscardCards(battle, actor.id)
    ) {
      const randomCard = discardableCards[Math.floor(Math.random() * discardableCards.length)];
      if (randomCard) {
        handleDiscardCards(actor.id, [randomCard.uid]);
        return;
      }
    }
    if (canPassTurn(battle, actor.id)) {
      handlePassTurn(actor.id);
    }
  }, [turnSecondsLeft, isTurnTimerPaused, turnTimerKey]);

  // AI turn, Daylily Imprisonment & Origin Peek automation when Right is controlled by AI (offline AI mode only)
  useEffect(() => {
    if (isOnline || isIntroPending || battle.winner || isLiCinematicBusy || pendingImprisonNeedsCinematic) return;
    if (rightMode === 'AI' && (battle.ailanImprisonPendingQueue?.length ?? 0) > 0) {
      const headId = battle.ailanImprisonPendingQueue[0];
      if (battle.fighters[headId].side === 'right') {
        const remainingHold = Math.max(0, whiteShadowHoldUntilRef.current - Date.now());
        const delay = Math.max(scaleSpeedMs(520), remainingHold + scaleSpeedMs(120));
        const timer = window.setTimeout(() => {
          const aiTarget = pickAiAilanImprisonTarget(battle, headId);
          if (aiTarget) {
            handleSubmitAilanImprison(headId, aiTarget);
          }
        }, delay);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    if (rightMode === 'AI' && !hasPendingImprison && battle.shulkVisionPendingQueue.length > 0) {
      const headId = battle.shulkVisionPendingQueue[0];
      if (battle.fighters[headId].side === 'right') {
        const remainingHold = Math.max(0, whiteShadowHoldUntilRef.current - Date.now());
        const delay = Math.max(scaleSpeedMs(550), remainingHold + scaleSpeedMs(120));
        const timer = window.setTimeout(() => {
          const choice = pickAiShulkVision(battle, headId);
          handleSubmitShulkVision(headId, choice.targetId, choice.visionType);
        }, delay);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    if (rightMode === 'AI' && !hasPendingImprison && battle.shulkVisionPendingQueue.length === 0 && battle.activeSide === 'right') {
      const remainingHold = Math.max(0, whiteShadowHoldUntilRef.current - Date.now());
      const delay = Math.max(scaleSpeedMs(460), remainingHold + scaleSpeedMs(150));
      const timer = window.setTimeout(() => {
        if (!battle.activeFighterId.startsWith('summon_') && shouldAiSwapPositions(battle, battle.activeFighterId as FighterId)) {
          handleSwapPositions(battle.activeFighterId as FighterId);
          return;
        }
        if (shouldAiPassTurn(battle, battle.activeFighterId)) {
          handlePassTurn(battle.activeFighterId);
          return;
        }
        const aiDiscardUids = pickAiDiscardUids(battle, battle.activeFighterId);
        if (aiDiscardUids && aiDiscardUids.length > 0) {
          handleDiscardCards(battle.activeFighterId, aiDiscardUids);
          return;
        }
        const aiEnemyTarget = pickAiTarget(battle, battle.activeFighterId);
        const cardUid = pickAiCard(battle, battle.activeFighterId, aiEnemyTarget);
        if (cardUid) {
          const aiActor = getCombatant(battle, battle.activeFighterId);
          if (!aiActor) return;
          const chosenCard = aiActor.hand.find((c) => c.uid === cardUid);
          const aiTarget: CombatantId =
            chosenCard && isAllySupportCardDef(chosenCard.defId) && !battle.activeFighterId.startsWith('summon_')
              ? pickAiAllyTarget(battle, battle.activeFighterId as FighterId, chosenCard.defId)
              : aiEnemyTarget;
          const aiGuess =
            !aiActor.isSummon &&
            aiActor.charId === 'luoluowei' &&
            chosenCard?.defId !== 'luo_delusion'
              ? pickAiLuoluoweiGuess(battle, aiActor.id, cardUid)
              : undefined;
          const aiBurialCount =
            chosenCard?.defId === 'nit_ghost_burial'
              ? pickAiNitonaBurialCount(battle, aiActor.id)
              : undefined;
          executePlay(battle.activeFighterId, cardUid, aiTarget, aiGuess, aiBurialCount);
        } else if (canPassTurn(battle, battle.activeFighterId)) {
          handlePassTurn(battle.activeFighterId);
        }
      }, delay);
      return () => window.clearTimeout(timer);
    }
  }, [
    isOnline,
    isIntroPending,
    battle,
    rightMode,
    isLiCinematicBusy,
    hasPendingImprison,
    pendingImprisonNeedsCinematic,
    effectiveBattleSpeed,
    scaleSpeedMs,
  ]);

  // Keyboard shortcuts 1-4 for active local human fighter's hand (Esc cancels discard mode or closes modals)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isLiCinematicBusy) return;
      if (e.key === 'Escape' && luoGuessModalCard) {
        setLuoGuessModalCard(null);
        return;
      }
      if (e.key === 'Escape' && nitBurialModalCard) {
        setNitBurialModalCard(null);
        return;
      }
      if (e.key === 'Escape' && showCompendiumModal) {
        setShowCompendiumModal(false);
        return;
      }
      if (e.key === 'Escape' && showRulesModal) {
        setShowRulesModal(false);
        return;
      }
      if (e.key === 'Escape' && isDiscardMode) {
        setIsDiscardMode(false);
        setDiscardSelectedUids([]);
        return;
      }
      if (isDiscardMode || luoGuessModalCard || nitBurialModalCard) return;
      if (
        isIntroPending ||
        battle.winner ||
        hasPendingImprison ||
        battle.shulkVisionPendingQueue.length > 0 ||
        showRulesModal ||
        showCompendiumModal
      ) {
        return;
      }
      if (isOnline && onlineCtx && battle.activeSide !== onlineCtx.yourSide) return;
      if (!isOnline && rightMode === 'AI' && battle.activeSide === 'right') return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1) return;
      const activeActor = getCombatant(battle, battle.activeFighterId);
      const card = activeActor?.hand[idx];
      if (activeActor && card && !isCardBlockedByPyramid(card)) {
        executePlay(activeActor.id, card.uid);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    battle,
    isIntroPending,
    isOnline,
    onlineCtx,
    rightMode,
    showRulesModal,
    showCompendiumModal,
    isDiscardMode,
    luoGuessModalCard,
    nitBurialModalCard,
    isLiCinematicBusy,
  ]);

  const effectiveMuted = soundMutedProp ?? muted;
  const effectiveBgmMuted = bgmMutedProp ?? bgmMuted;

  const toggleMute = () => {
    if (onToggleSoundProp) {
      onToggleSoundProp();
      return;
    }
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const toggleBgm = () => {
    if (onToggleBgmProp) {
      onToggleBgmProp();
      return;
    }
    const next = !bgmMuted;
    setBgmMutedState(next);
    setBgmMuted(next);
  };

  const activeFighter = getCombatant(battle, battle.activeFighterId) ?? battle.fighters.left_0;
  const activeTargetId = getDefaultTargetId(
    battle,
    activeFighter.side,
    battle.selectedTargetByTeam[activeFighter.side]
  );
  const activeTarget =
    getCombatant(battle, activeTargetId) ??
    battle.fighters[activeFighter.side === 'left' ? 'right_0' : 'left_0'];
  const speedRefOpponent = getEffectiveSpeedOpponent(battle, activeFighter.id, activeTargetId);
  const rawSpeedRatioMsg = speedRefOpponent
    ? getSpeedRatioLabel(activeFighter.speed, speedRefOpponent.speed)
    : null;
  const speedRatioMsg =
    rawSpeedRatioMsg && activeTarget.charId === 'karma' && speedRefOpponent
      ? `${rawSpeedRatioMsg}（依${speedRefOpponent.name}判速）`
      : rawSpeedRatioMsg;

  const activeIsAnastasiaFront = isAnastasiaFrontMode(activeFighter);
  const yourTurnAnastasiaNeg = Boolean(
    battle.negativeFighters &&
      !battle.winner &&
      activeIsAnastasiaFront &&
      (isOnline && onlineCtx
        ? battle.activeSide === onlineCtx.yourSide
        : rightMode === 'AI'
          ? battle.activeSide === 'left'
          : true)
  );

  const candidateTargetSide: PlayerSide | null = battle.winner
    ? null
    : isOnline && onlineCtx
      ? getEnemySide(onlineCtx.yourSide)
      : rightMode === 'AI'
        ? 'right'
        : getEnemySide(battle.activeSide);
  const selectableTargetSide: PlayerSide | null =
    !yourTurnAnastasiaNeg &&
    candidateTargetSide &&
    (battle.format === '2v2' || getTeamLivingSummons(battle, candidateTargetSide).length > 0)
      ? candidateTargetSide
      : null;

  const negativeSelectableTargetSide: PlayerSide | null =
    yourTurnAnastasiaNeg && candidateTargetSide ? candidateTargetSide : null;

  const highlightTargetSide: PlayerSide | null = battle.winner
    ? null
    : isOnline && onlineCtx
      ? getEnemySide(onlineCtx.yourSide)
      : rightMode === 'AI'
        ? 'right'
        : getEnemySide(battle.activeSide);
  const displayedTargetHighlight: CombatantId | null =
    !yourTurnAnastasiaNeg &&
    highlightTargetSide &&
    (battle.format === '2v2' || getTeamLivingSummons(battle, highlightTargetSide).length > 0)
      ? isOnline && onlineCtx
        ? getDefaultTargetId(
            battle,
            onlineCtx.yourSide,
            battle.selectedTargetByTeam[onlineCtx.yourSide]
          )
        : rightMode === 'AI'
          ? getDefaultTargetId(battle, 'left', battle.selectedTargetByTeam.left)
          : activeTargetId
      : null;

  const displayedNegativeTargetHighlight: CombatantId | null =
    yourTurnAnastasiaNeg && highlightTargetSide && battle.negativeFighters
      ? isOnline && onlineCtx
        ? getDefaultNegativeTargetId(
            battle,
            onlineCtx.yourSide,
            battle.selectedNegativeTargetByTeam?.[onlineCtx.yourSide]
          )
        : rightMode === 'AI'
          ? getDefaultNegativeTargetId(battle, 'left', battle.selectedNegativeTargetByTeam?.left)
          : getDefaultNegativeTargetId(
              battle,
              activeFighter.side,
              battle.selectedNegativeTargetByTeam?.[activeFighter.side]
            )
      : null;

  const leftTargetId = getDefaultTargetId(battle, 'left', battle.selectedTargetByTeam.left);
  const rightTargetId = getDefaultTargetId(battle, 'right', battle.selectedTargetByTeam.right);
  const leftNegativeTargetId = battle.negativeFighters
    ? getDefaultNegativeTargetId(battle, 'left', battle.selectedNegativeTargetByTeam?.left)
    : leftTargetId;
  const rightNegativeTargetId = battle.negativeFighters
    ? getDefaultNegativeTargetId(battle, 'right', battle.selectedNegativeTargetByTeam?.right)
    : rightTargetId;

  const isLeftTeamActive =
    !battle.winner &&
    battle.activeSide === 'left' &&
    (!isOnline || onlineCtx?.yourSide === 'left');
  const isRightTeamActive =
    !battle.winner &&
    battle.activeSide === 'right' &&
    (isOnline ? onlineCtx?.yourSide === 'right' : rightMode === 'HUMAN');

  const leftIdiyasCanSelectAlly =
    battle.format === '2v2' &&
    !battle.winner &&
    activeFighter.side === 'left' &&
    (activeFighter.charId === 'idiyas' ||
      activeFighter.charId === 'manas' ||
      (activeFighter.charId === 'vivian_anastasia' && activeFighter.twinMode === 'anastasia')) &&
    getLivingTeamFighters(battle, 'left').length > 1 &&
    (!isOnline || onlineCtx?.yourSide === 'left');
  const rightIdiyasCanSelectAlly =
    battle.format === '2v2' &&
    !battle.winner &&
    activeFighter.side === 'right' &&
    (activeFighter.charId === 'idiyas' ||
      activeFighter.charId === 'manas' ||
      (activeFighter.charId === 'vivian_anastasia' && activeFighter.twinMode === 'anastasia')) &&
    getLivingTeamFighters(battle, 'right').length > 1 &&
    (isOnline ? onlineCtx?.yourSide === 'right' : rightMode === 'HUMAN');
  const leftAllyTargetId = getDefaultAllyTargetId(
    battle,
    'left',
    battle.selectedAllyTargetByTeam.left,
    activeFighter.side === 'left' ? activeFighter.id : 'left_0'
  );
  const rightAllyTargetId = getDefaultAllyTargetId(
    battle,
    'right',
    battle.selectedAllyTargetByTeam.right,
    activeFighter.side === 'right' ? activeFighter.id : 'right_0'
  );

  const opponentDisconnected =
    isOnline &&
    onlineCtx &&
    (onlineCtx.yourSide === 'left'
      ? !onlineCtx.room.rightConnected
      : !onlineCtx.room.leftConnected);

  const renderHandPanel = (teamSide: PlayerSide) => {
    const isLeft = teamSide === 'left';
    const teamIds = getTeamFighterIds(teamSide, battle.format);
    const orderedTeamIds = getOrderedTeamFighterIds(battle, teamSide);
    const teamSummons = getTeamLivingSummons(battle, teamSide);
    const viewedCandidate = getCombatant(battle, viewedCombatantByTeam[teamSide]);
    const displayedFighter =
      viewedCandidate &&
      viewedCandidate.side === teamSide &&
      (!viewedCandidate.isSummon || isFighterAlive(viewedCandidate))
        ? viewedCandidate
        : battle.fighters[teamIds[0]];
    const teamTargetId = isLeft ? leftTargetId : rightTargetId;
    const enemySide = getEnemySide(teamSide);
    const activeSideCombatant = getCombatant(battle, battle.activeFighterId);
    const useNegativeTargets = Boolean(
      battle.negativeFighters &&
        !battle.winner &&
        activeSideCombatant &&
        activeSideCombatant.side === teamSide &&
        isAnastasiaFrontMode(activeSideCombatant)
    );
    const teamNegativeTargetId = isLeft ? leftNegativeTargetId : rightNegativeTargetId;
    const effectiveEnemyTargetId = useNegativeTargets ? teamNegativeTargetId : teamTargetId;
    const targetFighter =
      (useNegativeTargets
        ? getNegativeFighter(battle, effectiveEnemyTargetId)
        : getCombatant(battle, effectiveEnemyTargetId)) ??
      battle.fighters[enemySide === 'left' ? 'left_0' : 'right_0'];
    const allyTargetId = getDefaultAllyTargetId(
      battle,
      teamSide,
      battle.selectedAllyTargetByTeam[teamSide],
      displayedFighter.isSummon ? teamIds[0] : (displayedFighter.id as FighterId)
    );
    const allyTargetFighter = battle.fighters[allyTargetId];
    const livingAllies = getLivingTeamFighters(battle, teamSide);
    const orderedEnemyIds = getOrderedTeamFighterIds(battle, enemySide);
    const enemySummons = getTeamLivingSummons(battle, enemySide);
    const negEnemySummons = battle.negativeSummons
      ? Object.values(battle.negativeSummons).filter(
          (s) => s.side === enemySide && s.hp > 0
        )
      : [];
    const isThisTeamActive = isLeft ? isLeftTeamActive : isRightTeamActive;
    const isDisplayedActing =
      !battle.winner &&
      displayedFighter.id === battle.activeFighterId &&
      (isOnline && onlineCtx
        ? onlineCtx.yourSide === teamSide
        : isLeft || rightMode === 'HUMAN');
    const isHidden = false;
    const canChooseTargetHere =
      !battle.winner &&
      (isOnline && onlineCtx
        ? onlineCtx.yourSide === teamSide
        : isLeft
          ? isLeftTeamActive || rightMode === 'AI'
          : isRightTeamActive);
    const targetableEnemies = useNegativeTargets
      ? getTargetableNegativeEnemyCombatants(battle, enemySide)
      : getTargetableEnemyCombatants(battle, enemySide);
    const hasTargetableEnemies = targetableEnemies.length > 0;
    const freeSwapHere = hasTeamFreeSwap(battle, teamSide);
    const canSwapHere =
      battle.format === '2v2' &&
      !hasPendingImprison &&
      battle.shulkVisionPendingQueue.length === 0 &&
      isThisTeamActive &&
      !battle.activeFighterId.startsWith('summon_') &&
      canSwapTeamPositions(battle, battle.activeFighterId as FighterId);
    const canPassHere =
      !hasPendingImprison &&
      battle.shulkVisionPendingQueue.length === 0 &&
      isThisTeamActive &&
      canPassTurn(battle, battle.activeFighterId);
    const isIneDiscardMulti = displayedFighter.charId === 'ine' && !displayedFighter.isSummon;
    const isLuoBlindCaster = displayedFighter.charId === 'luoluowei' && !displayedFighter.isSummon;
    const canDiscardHere =
      isDisplayedActing &&
      !hasPendingImprison &&
      battle.shulkVisionPendingQueue.length === 0 &&
      canDiscardCards(battle, displayedFighter.id);
    const showAllySupportPicker =
      battle.format === '2v2' &&
      !displayedFighter.isSummon &&
      (displayedFighter.charId === 'idiyas' ||
        displayedFighter.charId === 'manas' ||
        (displayedFighter.charId === 'vivian_anastasia' &&
          displayedFighter.twinMode === 'anastasia')) &&
      livingAllies.length > 1 &&
      canChooseTargetHere;

    const waitingMsg =
      !battle.winner && battle.activeSide === teamSide
        ? isOnline && onlineCtx && onlineCtx.yourSide !== teamSide
          ? '對手出牌中…'
          : !isLeft && rightMode === 'AI'
            ? '電腦思考中…'
            : null
        : null;

    const prioritizeFirstOnMobile = isOnline && onlineCtx?.yourSide === teamSide;

    return (
      <section
        className={`rounded-xl border p-3 phone-landscape:p-2 transition-colors ${
          prioritizeFirstOnMobile ? 'order-first xl:order-none' : ''
        } ${
          isThisTeamActive
            ? 'bg-[#151B26]/95 border-[#D4A853]/75'
            : 'bg-[#0F141C]/80 border-white/10'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 phone-landscape:gap-1.5 mb-2.5 phone-landscape:mb-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {battle.format === '2v2' || teamSummons.length > 0 ? (
              <>
                {orderedTeamIds.map((fid) => {
                  const f = battle.fighters[fid];
                  const alive = isFighterAlive(f);
                  const isSelectedTab = displayedFighter.id === fid;
                  const isActingNow = battle.activeFighterId === fid && !battle.winner;
                  return (
                    <button
                      key={fid}
                      type="button"
                      onClick={() =>
                        setViewedCombatantByTeam((prev) => ({ ...prev, [teamSide]: fid }))
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        isSelectedTab
                          ? isActingNow
                            ? 'bg-[#C83E37] border-[#F5C563] text-white'
                            : 'bg-[#1E2636] border-[#D4A853]/60 text-[#F4F1EA]'
                          : 'bg-[#0B0E14]/80 border-white/10 text-[#94A3B8] hover:text-white'
                      } ${!alive ? 'opacity-50 line-through' : ''}`}
                    >
                      <span>
                        {battle.format === '2v2' ? `${f.slot === 0 ? '前鋒' : '副將'}·` : ''}
                        {f.name}
                      </span>
                      {isActingNow && <span className="text-[10px] text-[#FDE047]">行動中</span>}
                    </button>
                  );
                })}
                {teamSummons.map((s) => {
                  const isSelectedTab = displayedFighter.id === s.id;
                  const isActingNow = battle.activeFighterId === s.id && !battle.winner;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() =>
                        setViewedCombatantByTeam((prev) => ({ ...prev, [teamSide]: s.id }))
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        isSelectedTab
                          ? isActingNow
                            ? 'bg-[#B45309] border-[#F59E0B] text-white'
                            : 'bg-[#1E2636] border-[#F59E0B]/70 text-[#FEF3C7]'
                          : 'bg-[#0B0E14]/80 border-[#F59E0B]/25 text-[#FCD34D] hover:border-[#F59E0B]/60'
                      }`}
                    >
                      <span>召喚·{s.name}</span>
                      {s.summonPendingActivation && (
                        <span className="text-[10px] text-[#94A3B8]">待命</span>
                      )}
                      {isActingNow && <span className="text-[10px] text-[#FDE047]">行動中</span>}
                    </button>
                  );
                })}
              </>
            ) : (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium border bg-[#1E2636] border-[#D4A853]/60 text-[#F4F1EA]">
                <span>{displayedFighter.name}</span>
                {battle.activeFighterId === displayedFighter.id && !battle.winner && (
                  <span className="text-[10px] text-[#FDE047]">行動中</span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setCardDetailMode((prev) => (prev === 'detailed' ? 'concise' : 'detailed'))
              }
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                cardDetailMode === 'concise'
                  ? 'border-[#38BDF8]/60 bg-[#0C4A6E]/45 text-[#BAE6FD]'
                  : 'border-white/15 bg-white/5 hover:border-white/30 text-[#CBD5E1]'
              }`}
              title="切換牌面敘述為詳細版本（含數值）或簡略版本（移除數值）"
            >
              <ScrollText className="w-3 h-3" aria-hidden="true" />
              <span>{cardDetailMode === 'concise' ? '牌面：簡略' : '牌面：詳細'}</span>
            </button>
            {canDiscardHere && (
              <button
                type="button"
                disabled={pendingSwap || Boolean(pendingCardUid)}
                onClick={() => {
                  setIsDiscardMode((prev) => !prev);
                  setDiscardSelectedUids([]);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  isDiscardMode
                    ? 'border-[#FB7185] bg-[#E11D48] text-white'
                    : 'border-white/20 bg-white/5 hover:border-[#FB7185]/70 hover:text-[#FECDD3] text-[#CBD5E1]'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isDiscardMode
                    ? '取消棄牌'
                    : isIneDiscardMulti
                      ? '棄牌（最多2張+抽1）'
                      : isLuoBlindCaster
                        ? '棄牌（+15甲·耗1次）'
                        : '棄牌（耗1次）'}
                </span>
              </button>
            )}
            {isDisplayedActing && (
              <>
                {turnTimerEnabled && (
                  <span
                    className={`inline-flex items-center gap-1 font-mono-num tabular-nums px-2 py-0.5 rounded border whitespace-nowrap ${
                      turnSecondsLeft <= 5
                        ? 'bg-[#7F1D1D]/80 border-[#F87171]/75 text-[#FECACA] animate-pulse'
                        : 'bg-[#0D1118]/90 border-[#D4A853]/45 text-[#FDE68A]'
                    }`}
                    title="計時秒：每次出牌輪次限時 15 秒，超時將隨機丟棄 1 張手牌"
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    計時 {turnSecondsLeft}s
                  </span>
                )}
                <span className="text-[#F5C563] font-medium whitespace-nowrap">
                  剩 {battle.actionsRemaining} 張
                </span>
              </>
            )}
            {waitingMsg && (
              <span className="text-[#F5C563] font-medium whitespace-nowrap">{waitingMsg}</span>
            )}
            <span className="font-mono-num text-[#94A3B8] whitespace-nowrap">
              牌堆 {displayedFighter.deck.length} 張
            </span>
          </div>
        </div>

        {isDisplayedActing && displayedFighter.charId === 'karma' && battle.interruptedTurnContext !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[#DC2626]/45 text-xs text-[#FECACA]">
            <span className="font-bold">
              惡神指引觸發！隊友遭受敵方卡牌攻擊，業可立即反擊打出 1 張咒術牌
            </span>
          </div>
        )}

        {canDiscardHere && isDiscardMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[#FB7185]/35 text-xs text-[#FECDD3]">
            {isIneDiscardMulti ? (
              <>
                <span className="font-medium">
                  伊涅棄牌模式：可點選 1～2 張手牌後按下「確定棄牌」（棄牌後補抽 1 張牌，且 50% 機率不消耗出牌次數
                  {displayedFighter.ineFreeDiscardUsedThisAction
                    ? '；本次出牌機會免耗次已觸發'
                    : '，每次出牌機會限一次'}
                  ，自身速度 +2 至下次出牌）
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={discardSelectedUids.length === 0 || pendingSwap || Boolean(pendingCardUid)}
                    onClick={() => handleDiscardCards(displayedFighter.id, discardSelectedUids)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#F472B6] bg-[#DB2777] hover:bg-[#BE185D] disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    確定棄牌 ({discardSelectedUids.length}/2)
                  </button>
                  {discardSelectedUids.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDiscardSelectedUids([])}
                      className="text-[11px] underline text-[#FBCFE8] hover:text-white cursor-pointer whitespace-nowrap"
                    >
                      清除選擇
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDiscardMode(false);
                      setDiscardSelectedUids([]);
                    }}
                    className="text-[11px] underline text-[#FDA4AF] hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    返回出牌 (Esc)
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="font-medium">
                  棄牌模式：點擊下方任一張手牌直接丟棄（
                  {displayedFighter.charId === 'karma'
                    ? '消耗本次惡神指引反擊機會'
                    : isLuoBlindCaster
                      ? '消耗 1 次出牌機會，並獲得 +15 護甲（持續 2 回合）與速度 +2'
                      : '消耗 1 次出牌機會，自身速度 +2 持續至下次出牌'}
                  {displayedFighter.charId === 'li'
                    ? '；璃丟棄水袖藏刀／踏浪遠行／清泉凝望將獲得【瀑流斬】'
                    : displayedFighter.charId === 'celesa' && !displayedFighter.isSummon
                      ? '；瑟蕾莎每次棄牌將額外獲得 1 層「戰術」'
                      : ''}
                  ）
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsDiscardMode(false);
                    setDiscardSelectedUids([]);
                  }}
                  className="text-[11px] underline text-[#FDA4AF] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  返回出牌 (Esc)
                </button>
              </>
            )}
          </div>
        )}

        {(battle.format === '2v2' || enemySummons.length > 0 || useNegativeTargets) &&
          (canChooseTargetHere || canSwapHere) && (
          <div className="flex flex-wrap items-center justify-between gap-2 phone-landscape:gap-1.5 mb-2.5 phone-landscape:mb-1.5 pb-2 phone-landscape:pb-1 border-b border-white/10 text-xs phone-landscape:text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5 text-[#CBD5E1]">
              <Crosshair
                className={`w-3.5 h-3.5 shrink-0 ${useNegativeTargets ? 'text-[#E5E7EB]' : 'text-[#EF4444]'}`}
                aria-hidden="true"
              />
              <span className="whitespace-nowrap">
                {useNegativeTargets ? '反世界目標：' : '攻擊目標：'}
              </span>
              {useNegativeTargets ? (
                <>
                  {orderedEnemyIds.map((eid) => {
                    const negEnemy = battle.negativeFighters?.[eid];
                    if (!negEnemy) return null;
                    const enemyAlive = negEnemy.hp > 0;
                    const enemyTargetable = isNegativeCombatantSelectable(negEnemy);
                    const selected = teamNegativeTargetId === eid;
                    const isDeputy = battle.format === '2v2' && negEnemy.slot === 1;
                    return (
                      <button
                        key={`neg-${eid}`}
                        type="button"
                        disabled={!enemyTargetable || !canChooseTargetHere}
                        onClick={() => handleSelectTarget(teamSide, eid, 'negative')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                          !enemyTargetable
                            ? `bg-[#0A0D12] border-white/5 text-[#475569] cursor-not-allowed ${!enemyAlive ? 'line-through' : ''}`
                            : selected
                              ? 'bg-[#3F3F46] border-[#F4F4F5] text-white shadow cursor-pointer'
                              : 'bg-[#0D1118] border-white/20 text-[#D4D4D8] hover:border-white/55 cursor-pointer'
                        }`}
                      >
                        <span>
                          {battle.format === '2v2' ? `${isDeputy ? '副將' : '前鋒'}·` : ''}
                          {negEnemy.name}
                        </span>
                        <span className="font-mono-num text-[11px] opacity-85">
                          {enemyAlive && !enemyTargetable
                            ? '(禁錮)'
                            : `(${negEnemy.hp}${negEnemy.charId === 'nitona' ? '%' : ''})`}
                        </span>
                      </button>
                    );
                  })}
                  {negEnemySummons.map((summon) => {
                    const selected = teamNegativeTargetId === summon.id;
                    return (
                      <button
                        key={`neg-${summon.id}`}
                        type="button"
                        disabled={!canChooseTargetHere}
                        onClick={() => handleSelectTarget(teamSide, summon.id, 'negative')}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#3F3F46] border-[#F4F4F5] text-white shadow cursor-pointer'
                            : 'bg-[#0D1118] border-white/25 text-[#E4E4E7] hover:border-white/60 cursor-pointer'
                        }`}
                      >
                        <span>負·召喚·{summon.name}</span>
                        <span className="font-mono-num text-[11px] opacity-85">
                          ({summon.hp})
                        </span>
                      </button>
                    );
                  })}
                </>
              ) : (
                <>
                  {orderedEnemyIds.map((eid) => {
                    const enemy = battle.fighters[eid];
                    const enemyAlive = isFighterAlive(enemy);
                    const enemyTargetable = isCombatantSelectableAsEnemyTarget(battle, enemy);
                    const isProtectedBySummons =
                      enemyAlive &&
                      enemy.charId === 'celesa' &&
                      hasLivingSummons(battle, enemy.id);
                    const selected = teamTargetId === eid;
                    const isDeputy = battle.format === '2v2' && enemy.slot === 1;
                    const deputyTag =
                      isDeputy &&
                      !displayedFighter.isSummon &&
                      displayedFighter.charId === 'shulk' &&
                      displayedFighter.shulkJumpDeputyCharges > 0
                        ? '襲+20%'
                        : '';
                    return (
                      <button
                        key={eid}
                        type="button"
                        disabled={!enemyTargetable || !canChooseTargetHere}
                        onClick={() => handleSelectTarget(teamSide, eid)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                          !enemyTargetable
                            ? `bg-[#0A0D12] border-white/5 text-[#475569] cursor-not-allowed ${!enemyAlive ? 'line-through' : ''}`
                            : selected
                              ? 'bg-[#7F1D1D]/80 border-[#EF4444] text-white shadow cursor-pointer'
                              : 'bg-[#0D1118] border-white/15 text-[#CBD5E1] hover:border-[#EF4444]/60 cursor-pointer'
                        }`}
                      >
                        <span>
                          {battle.format === '2v2' ? `${isDeputy ? '副將' : '前鋒'}·` : ''}
                          {enemy.name}
                        </span>
                        <span className="font-mono-num text-[11px] opacity-85">
                          {enemyAlive && !enemyTargetable
                            ? '(禁錮)'
                            : isProtectedBySummons
                              ? `(${enemy.hp}${enemy.charId === 'nitona' ? '%' : ''}·召喚承傷)`
                              : `(${enemy.hp}${enemy.charId === 'nitona' ? '%' : ''})`}
                        </span>
                        {enemyTargetable && deputyTag && (
                          <span className="font-mono-num text-[10px] font-bold text-[#5EEAD4]">
                            {deputyTag}
                          </span>
                        )}
                      </button>
                    );
                  })}
                  {enemySummons.map((summon) => {
                    const selected = teamTargetId === summon.id;
                    return (
                      <button
                        key={summon.id}
                        type="button"
                        disabled={!canChooseTargetHere}
                        onClick={() => handleSelectTarget(teamSide, summon.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium transition-colors whitespace-nowrap ${
                          selected
                            ? 'bg-[#7F1D1D]/80 border-[#EF4444] text-white shadow cursor-pointer'
                            : 'bg-[#0D1118] border-[#F59E0B]/35 text-[#FDE68A] hover:border-[#EF4444]/60 cursor-pointer'
                        }`}
                      >
                        <span>召喚·{summon.name}</span>
                        <span className="font-mono-num text-[11px] opacity-85">
                          ({summon.hp})
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {canSwapHere && (
              <button
                type="button"
                disabled={pendingSwap || Boolean(pendingCardUid)}
                onClick={() => handleSwapPositions(battle.activeFighterId as FighterId)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                  freeSwapHere
                    ? 'border-[#2DD4BF]/75 bg-[#0F766E]/35 hover:bg-[#0F766E]/55 text-[#5EEAD4]'
                    : 'border-[#D4A853]/65 bg-[#D4A853]/15 hover:bg-[#D4A853]/30 text-[#F5C563]'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {pendingSwap
                    ? '換位同步中…'
                    : freeSwapHere
                      ? battle.fighters[`${teamSide}_0`].luoFreeSwapActive ||
                        battle.fighters[`${teamSide}_1`].luoFreeSwapActive
                        ? '免費交換前鋒/副將（心如明鏡）'
                        : battle.fighters[`${teamSide}_0`].daioshukeFreeSwapActive ||
                            battle.fighters[`${teamSide}_1`].daioshukeFreeSwapActive
                          ? '免費交換前鋒/副將（＆＊＃）'
                          : '免費交換前鋒/副將（襲）'
                      : '交換前鋒/副將（耗1次）'}
                </span>
              </button>
            )}
          </div>
        )}

        {canPassHere && (() => {
          const isMoonlessBlocked = isKagetsukiMoonlessBlocked(battle, battle.activeFighterId);
          const activePassActor = getCombatant(battle, battle.activeFighterId);
          const isLuoEmptyHandPass = Boolean(
            activePassActor &&
              !activePassActor.isSummon &&
              activePassActor.charId === 'luoluowei' &&
              activePassActor.hand.length === 0
          );
          const isGenericEmptyHandPass = Boolean(
            activePassActor &&
              !isLuoEmptyHandPass &&
              activePassActor.hand.length === 0
          );
          const isTwinNoUsablePass = Boolean(
            activePassActor &&
              !activePassActor.isSummon &&
              activePassActor.charId === 'vivian_anastasia' &&
              activePassActor.hand.length > 0 &&
              hasTargetableEnemies
          );
          const isPyramidSealedAllPass = Boolean(
            activePassActor &&
              activePassActor.hand.length > 0 &&
              activePassActor.hand.every((c) => isCardBlockedByPyramid(c))
          );
          return (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 mb-2.5 pb-2 border-b text-xs ${
                isMoonlessBlocked
                  ? 'border-indigo-400/35'
                  : isPyramidSealedAllPass
                    ? 'border-amber-400/40'
                    : isLuoEmptyHandPass || isGenericEmptyHandPass
                      ? 'border-slate-400/35'
                      : 'border-white/10'
              }`}
            >
              <span
                className={
                  isMoonlessBlocked
                    ? 'text-indigo-200 font-medium'
                    : isPyramidSealedAllPass
                      ? 'text-[#FDE68A] font-medium'
                      : isLuoEmptyHandPass || isGenericEmptyHandPass
                        ? 'text-[#E2E8F0] font-medium'
                        : 'text-[#FDA4AF] font-medium'
                }
              >
                {isMoonlessBlocked
                  ? '「無月暗夜」籠罩：影月目前無法出任何卡牌（無月暗夜結束時將回復 35% 已損生命）'
                  : isPyramidSealedAllPass
                    ? '金字塔封印：目前手牌皆被封入金字塔而無法打出或丟棄，可選擇「跳過出牌輪次」'
                    : isLuoEmptyHandPass
                      ? '心盲妄想：洛洛薇目前手牌為零（不視為無手牌），可選擇「跳過回合」'
                      : isGenericEmptyHandPass
                        ? '目前手牌為零（無可出之牌），可選擇「跳過回合」'
                        : !hasTargetableEnemies
                          ? useNegativeTargets
                            ? '反世界目前無可指定的敵方目標，可選擇跳過本次行動'
                            : '敵方角色目前皆被「日光蘭之境」禁錮而無法指定，可選擇跳過本次行動'
                          : isTwinNoUsablePass
                            ? '雙生一方陣亡或無可用目標，目前手牌皆無法施放，可選擇棄牌或「跳過回合」'
                            : '手牌僅餘「墮落」，可選擇保留不施放並「跳過回合」'}
              </span>
              <button
                type="button"
                disabled={pendingSwap || Boolean(pendingCardUid)}
                onClick={() => handlePassTurn(battle.activeFighterId)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border disabled:opacity-60 font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  isMoonlessBlocked
                    ? 'border-indigo-400/70 bg-indigo-500/25 hover:bg-indigo-500/40 text-indigo-100'
                    : isPyramidSealedAllPass
                      ? 'border-amber-400/70 bg-amber-500/25 hover:bg-amber-500/40 text-[#FEF3C7]'
                      : isLuoEmptyHandPass || isGenericEmptyHandPass
                        ? 'border-slate-300/65 bg-slate-500/25 hover:bg-slate-500/40 text-[#F1F5F9]'
                        : 'border-[#FB7185]/70 bg-[#E11D48]/20 hover:bg-[#E11D48]/35 text-[#FECDD3]'
                }`}
              >
                <span>
                  {pendingSwap
                    ? '同步中…'
                    : isPyramidSealedAllPass
                      ? '跳過出牌輪次'
                      : isLuoEmptyHandPass || isGenericEmptyHandPass || isTwinNoUsablePass
                        ? '跳過回合'
                        : isMoonlessBlocked || !hasTargetableEnemies
                          ? '跳過本次行動'
                          : '跳過回合'}
                </span>
              </button>
            </div>
          );
        })()}

        {showAllySupportPicker && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5 pb-2 border-b border-white/10 text-xs">
            <span
              className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${
                displayedFighter.charId === 'manas'
                  ? 'text-[#86EFAC]'
                  : displayedFighter.charId === 'vivian_anastasia'
                    ? 'text-[#DDD6FE]'
                    : 'text-[#FDE68A]'
              }`}
            >
              <Sparkles
                className={`w-3.5 h-3.5 ${
                  displayedFighter.charId === 'manas'
                    ? 'text-[#22C55E]'
                    : displayedFighter.charId === 'vivian_anastasia'
                      ? 'text-[#A78BFA]'
                      : 'text-[#FACC15]'
                }`}
                aria-hidden="true"
              />
              {displayedFighter.charId === 'manas'
                ? '自然施放目標（全技能可選自身或隊友）：'
                : displayedFighter.charId === 'vivian_anastasia'
                  ? '異世援護目標（反世界自己或隊友）：'
                  : '聖光目標（祈禱/禱告）：'}
            </span>
            {teamIds.map((aid) => {
              const ally = battle.fighters[aid];
              const negAlly =
                displayedFighter.charId === 'vivian_anastasia'
                  ? battle.negativeFighters?.[aid]
                  : undefined;
              const allyAlive = isFighterAlive(ally);
              const selected = allyTargetId === aid;
              const isSelf = aid === displayedFighter.id;
              const shownHp = negAlly ? negAlly.hp : ally.hp;
              const shownMaxHp = negAlly ? negAlly.maxHp : ally.maxHp;
              return (
                <button
                  key={aid}
                  type="button"
                  disabled={!allyAlive}
                  onClick={() => handleSelectAllyTarget(teamSide, aid)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                    !allyAlive
                      ? 'bg-[#0A0D12] border-white/5 text-[#475569] cursor-not-allowed line-through'
                      : selected
                        ? 'bg-[#854D0E]/75 border-[#FACC15] text-[#FEF9C3] cursor-pointer shadow'
                        : 'bg-[#0D1118] border-white/15 text-[#CBD5E1] hover:border-[#FACC15]/60 cursor-pointer'
                  }`}
                >
                  <span>
                    {isSelf ? '自己' : '隊友'}·{ally.name}
                  </span>
                  <span className="font-mono-num text-[11px] opacity-85">
                    ({shownHp}{ally.charId === 'nitona' ? '%' : ''}/{shownMaxHp}{ally.charId === 'nitona' ? '%' : ''})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col lg:flex-row phone-landscape:flex-row items-stretch lg:items-start phone-landscape:items-start gap-3 phone-landscape:gap-2">
          <div className="relative flex-1 min-w-0 flex items-center gap-2.5 phone-landscape:gap-1.5 overflow-x-auto pt-2.5 pb-2 px-0.5 arena-scroll">
            {(() => {
              let newDrawOrder = 0;
              return (
                <AnimatePresence
                  mode="popLayout"
                  key={`${displayedFighter.id}-${isIntroPending ? 'pending' : 'live'}`}
                >
                  {displayedFighter.hand.map((card, i) => {
                    const moonlessBlockedHere = isKagetsukiMoonlessBlocked(
                      battle,
                      displayedFighter.id
                    );
                    const enemyTargetUnavailable =
                      isEnemyTargetingCardDef(card.defId) && !hasTargetableEnemies;
                    const baseInteractive =
                      isDisplayedActing &&
                      !isLiCinematicBusy &&
                      !moonlessBlockedHere &&
                      !hasPendingImprison &&
                      battle.shulkVisionPendingQueue.length === 0 &&
                      !pendingCardUid &&
                      !pendingSwap;
                    const cardDiscardActive = baseInteractive && isDiscardMode;
                    const cardPyramidBlocked = cardDiscardActive
                      ? isCardPyramidSealed(card)
                      : isCardBlockedByPyramid(card);
                    const cardInteractive =
                      baseInteractive &&
                      !cardPyramidBlocked &&
                      (cardDiscardActive || !enemyTargetUnavailable);
                    const karmaPreviewAlly =
                      displayedFighter.charId === 'karma'
                        ? (() => {
                            const mateId = teamIds.find(
                              (aid) =>
                                aid !== displayedFighter.id && isFighterAlive(battle.fighters[aid])
                            );
                            return mateId ? battle.fighters[mateId] : displayedFighter;
                          })()
                        : allyTargetFighter;
                    const isNewlyDrawnCard =
                      !isIntroPending && !knownHandCardUidsRef.current.has(card.uid);
                    const drawStaggerIdx = isNewlyDrawnCard ? Math.min(newDrawOrder++, 6) : 0;
                    const drawDuration =
                      (prefersReducedMotion ? 0.14 : 0.34) / effectiveBattleSpeed;
                    const drawDelay = isNewlyDrawnCard
                      ? drawStaggerIdx *
                        ((prefersReducedMotion ? 0.025 : 0.055) / effectiveBattleSpeed)
                      : 0;
                    const layoutDuration =
                      (prefersReducedMotion ? 0.12 : 0.22) / effectiveBattleSpeed;

                    return (
                      <motion.div
                        key={card.uid}
                        layout="position"
                        className="shrink-0"
                        initial={
                          isNewlyDrawnCard
                            ? prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, x: 48, y: -12, scale: 0.92, rotate: 2.5 }
                            : false
                        }
                        animate={{ opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 }}
                        exit={
                          prefersReducedMotion
                            ? { opacity: 0, transition: { duration: 0.12 / effectiveBattleSpeed } }
                            : {
                                opacity: 0,
                                y: -18,
                                scale: 0.9,
                                transition: {
                                  duration: 0.16 / effectiveBattleSpeed,
                                  ease: 'easeOut',
                                },
                              }
                        }
                        transition={{
                          duration: drawDuration,
                          delay: drawDelay,
                          ease: [0.22, 1, 0.36, 1],
                          layout: { duration: layoutDuration, ease: [0.22, 1, 0.36, 1] },
                        }}
                      >
                        <CardView
                          card={card}
                          owner={displayedFighter}
                          opponent={targetFighter}
                          allyTarget={karmaPreviewAlly}
                          teamMembers={teamIds.map((id) => battle.fighters[id])}
                          climate={battle.climate}
                          descriptionMode={cardDetailMode}
                          difficulty={battleDifficulty}
                          isInteractive={cardInteractive}
                          isHidden={isHidden}
                          isDiscardMode={cardDiscardActive}
                          isDiscardSelected={
                            cardDiscardActive &&
                            isIneDiscardMulti &&
                            discardSelectedUids.includes(card.uid)
                          }
                          shortcutNumber={cardInteractive && !cardDiscardActive ? i + 1 : undefined}
                          onPlay={() => {
                            if (cardPyramidBlocked) return;
                            if (cardDiscardActive) {
                              if (isIneDiscardMulti) {
                                setDiscardSelectedUids((prev) => {
                                  if (prev.includes(card.uid)) {
                                    return prev.filter((id) => id !== card.uid);
                                  }
                                  if (prev.length >= 2) {
                                    return [prev[1], card.uid];
                                  }
                                  return [...prev, card.uid];
                                });
                              } else {
                                handleDiscardCards(displayedFighter.id, [card.uid]);
                              }
                            } else {
                              executePlay(displayedFighter.id, card.uid);
                            }
                          }}
                        />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              );
            })()}
            {displayedFighter.hand.length === 0 && (
              <div className="text-xs text-[#64748B] py-12 px-4">
                {displayedFighter.isSummon && displayedFighter.summonPendingActivation
                  ? '召喚物待命中（下回合啟動並抽牌）'
                  : isFighterAlive(displayedFighter)
                    ? !displayedFighter.isSummon && displayedFighter.charId === 'luoluowei'
                      ? '手牌為零（不視為無手牌，可點擊上方「跳過回合」）'
                      : '手牌已出完'
                    : '此角色已戰敗'}
              </div>
            )}
          </div>

          {displayedFighter.charId === 'daioshuke' && !displayedFighter.isSummon && !isHidden && (
            <aside
              aria-label="戴奧修克電容符號效果圖鑑"
              className="w-full lg:w-[328px] xl:w-[368px] phone-landscape:w-60 shrink-0 rounded-xl border border-[#38BDF8]/40 bg-[#091220]/90 p-2.5 phone-landscape:p-1.5 shadow-lg space-y-2 phone-landscape:space-y-1 phone-landscape:max-h-32 phone-landscape:overflow-y-auto arena-scroll"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#7DD3FC]">符號效果圖鑑</span>
                  {(displayedFighter.daioshukeSignalFloodRounds ?? 0) > 0 && (
                    <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0284C7]/45 text-[#E0F2FE] border border-[#7DD3FC]/50">
                      洪流全啟({displayedFighter.daioshukeSignalFloodRounds}T)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 font-mono-num text-[11px]">
                  {[0, 1, 2].map((slotIdx) => {
                    const sym = (displayedFighter.capacitorSlots ?? [])[slotIdx];
                    return (
                      <span
                        key={slotIdx}
                        className={`inline-flex items-center justify-center w-5 h-5 rounded border font-black ${
                          sym === '!'
                            ? 'bg-[#854D0E]/70 border-[#FDE047] text-[#FEF08A]'
                            : sym
                              ? 'bg-[#0284C7]/55 border-[#7DD3FC] text-white'
                              : 'bg-[#0D1118] border-white/15 text-[#475569]'
                        }`}
                      >
                        {sym ?? '·'}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono-num text-[#BAE6FD]">
                <span className="px-1.5 py-0.5 rounded bg-[#0C1829] border border-[#38BDF8]/25">
                  ＃ 充能
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#0C1829] border border-[#38BDF8]/25">
                  ＊ 劍擊
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#0C1829] border border-[#38BDF8]/25">
                  ＆ 核心
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#422006]/60 border border-[#FDE047]/40 text-[#FEF08A]">
                  ！ 任意符號
                </span>
              </div>

              <div className="space-y-1">
                {DAI_CAPACITOR_COMBOS.map((combo) => {
                  const slots = displayedFighter.capacitorSlots ?? [];
                  const floodAll = (displayedFighter.daioshukeSignalFloodRounds ?? 0) > 0;
                  const canExtend =
                    slots.length > 0 &&
                    slots.every((s, idx) => s === '!' || s === combo.code[idx]);
                  return (
                    <div
                      key={combo.code}
                      className={`flex items-center justify-between gap-2 rounded-md px-2 py-1 border text-[11px] transition-colors ${
                        floodAll
                          ? 'bg-[#082F49]/75 border-[#38BDF8]/70 text-[#F0F9FF]'
                          : canExtend
                            ? 'bg-[#0C2D48]/85 border-[#7DD3FC]/80 text-[#F0F9FF]'
                            : 'bg-[#0C111B]/80 border-white/10 text-[#CBD5E1]'
                      }`}
                    >
                      <span className="font-mono-num font-black tracking-widest text-[#7DD3FC] shrink-0">
                        {combo.displayCode}
                      </span>
                      <span className="text-right leading-tight">{combo.effect}</span>
                    </div>
                  );
                })}
              </div>
            </aside>
          )}
        </div>
      </section>
    );
  };

  const rematchVotesCount =
    onlineCtx ? (onlineCtx.room.rematchVotes.left ? 1 : 0) + (onlineCtx.room.rematchVotes.right ? 1 : 0) : 0;
  const myRematchVoted =
    onlineCtx &&
    (onlineCtx.yourSide === 'left'
      ? onlineCtx.room.rematchVotes.left
      : onlineCtx.room.rematchVotes.right);

  const canRunCriticalTremor =
    hasCriticalHpFighter &&
    !battle.winner &&
    !prefersReducedMotion &&
    !showEntryTransition &&
    !isLiCinematicBusy &&
    !showRulesModal &&
    !showCompendiumModal &&
    !showVictorySpotlight &&
    !showVictoryModal &&
    !luoGuessModalCard &&
    !nitBurialModalCard &&
    !isWaitingOnHumanVision &&
    !pendingImprisonAilanId;

  return (
    <div
      className={`relative min-h-screen w-full flex flex-col justify-between overflow-x-hidden ${
        sotetsuBattlefieldQuake && !prefersReducedMotion
          ? 'animate-sotetsu-quake'
          : isComboShaking
            ? 'animate-combo-shake'
            : isCriticalHpShaking && !prefersReducedMotion
              ? 'animate-critical-hp-shake'
              : canRunCriticalTremor
                ? 'animate-critical-hp-tremor'
                : ''
      }`}
    >
      <ActionCutInOverlay
        leftCutIn={sideCutIns.left}
        rightCutIn={sideCutIns.right}
        speedMultiplier={effectiveBattleSpeed}
      />
      <AkatsukiEdgeOverlay
        active={akatsukiEdgeOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleAkatsukiEdgeVideoDone}
        onSkip={handleAkatsukiEdgeVideoDone}
      />
      <YuyuchenInfiniteOverlay
        active={yuyuchenInfiniteOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleYuyuchenInfiniteDone}
        onSkip={handleYuyuchenInfiniteDone}
      />
      <VaChaosTransformOverlay
        active={vaChaosTransformOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleVaChaosTransformVideoDone}
        onSkip={handleVaChaosTransformVideoDone}
      />
      <VaOrderReturnOverlay
        active={vaOrderReturnOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleVaOrderReturnVideoDone}
        onSkip={handleVaOrderReturnVideoDone}
      />
      <HaileyWhiteShadowOverlay
        active={haileyUltOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleHaileyUltVideoDone}
        onSkip={handleHaileyUltVideoDone}
      />
      <HaileyBeamStrikeOverlay active={haileyBeamStrike} />
      <LushadelaMoonLinkOverlay active={lushadelaMoonLink} />
      <LushadelaPrayerOverlay
        active={lushadelaPrayerOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleLushadelaPrayerVideoDone}
        onSkip={handleLushadelaPrayerVideoDone}
      />
      <CelesaBeaconOverlay
        active={celesaBeaconOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleCelesaBeaconVideoDone}
        onSkip={handleCelesaBeaconVideoDone}
      />
      <IneStarbreakerOverlay
        active={ineStarOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleIneStarbreakerVideoDone}
        onSkip={handleIneStarbreakerVideoDone}
      />
      <IneStarlightStrikeOverlay active={ineStarStrike} />
      <AilanWhiteLightLinkOverlay active={ailanWhiteLink} />
      <AilanDaylilyOverlay
        active={ailanDaylilyOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleAilanDaylilyVideoDone}
        onSkip={handleAilanDaylilyVideoDone}
      />
      <NitonaPyramidStageOverlay active={nitonaShenfengPhase} />
      <NitonaShenfengOverlay
        active={nitonaShenfengOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleNitonaShenfengVideoDone}
        onSkip={handleNitonaShenfengVideoDone}
      />
      <SotetsuMountainOverlay
        active={sotetsuMountainOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleSotetsuMountainVideoDone}
        onSkip={handleSotetsuMountainVideoDone}
      />
      <LuoluoweiDelusionOverlay
        active={luoluoweiDelusionOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleLuoluoweiDelusionVideoDone}
        onSkip={handleLuoluoweiDelusionVideoDone}
      />
      <AuthorRockingHorseOverlay
        active={authorRockingHorseOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleAuthorRockingHorseVideoDone}
        onSkip={handleAuthorRockingHorseVideoDone}
      />
      <DaioshukeFloodOverlay
        active={daioshukeFloodOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleDaioshukeFloodVideoDone}
        onSkip={handleDaioshukeFloodVideoDone}
      />
      <KagetsukiHellGateOverlay
        active={kagetsukiHellGateOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleKagetsukiHellGateVideoDone}
        onSkip={handleKagetsukiHellGateVideoDone}
      />
      <ManasBreezeOverlay
        active={manasBreezeOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleManasBreezeVideoDone}
        onSkip={handleManasBreezeVideoDone}
      />
      <CalawayLuckyShotOverlay
        active={calawayLuckyOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleCalawayLuckyVideoDone}
        onSkip={handleCalawayLuckyVideoDone}
      />
      <EndaratFallOverlay
        active={endaratFallOverlay}
        speedMultiplier={effectiveBattleSpeed}
        onComplete={handleEndaratFallVideoDone}
        onSkip={handleEndaratFallVideoDone}
      />
      <ColdMoonFieldOverlay active={coldMoonOverlay} />
      <LiUltimateOverlay
        active={liUltimate}
        speedMultiplier={effectiveBattleSpeed}
        onTriggerWaterCurtain={() => {
          setIsLiWaterCurtainActive(true);
          setWaterCurtainSeq((s) => s + 1);
        }}
        onComplete={() => {
          setLiUltimate(null);
        }}
        onSkip={() => {
          setLiUltimate(null);
        }}
      />
      <WaterCurtainOverlay
        triggerSeq={waterCurtainSeq}
        speedMultiplier={effectiveBattleSpeed}
        onHalfway={resolvePendingLiUltimateAtHalfCurtain}
        onFinished={finishLiWaterCurtain}
      />

      {/* Animated Scene Climate Backdrop & Stage-Themed Canvas VFX Layer */}
      <SceneClimateBackdrop climate={battle.climate} />
      <StageThemeCanvasLayer
        climate={battle.climate}
        stageId={adventureCtx?.stageId}
        stageName={adventureCtx?.stageName}
      />

      {/* Subtle Crimson Tension Vignette when any combatant drops below 25% HP */}
      {hasCriticalHpFighter && !battle.winner && !showEntryTransition && !isLiCinematicBusy && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[15] transition-opacity duration-500"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 66%, rgba(185, 28, 28, 0.16) 92%, rgba(220, 38, 38, 0.28) 100%)',
          }}
        />
      )}

      {/* Ceremonial Pre-Battle Entry Transition */}
      <AnimatePresence>
        {showEntryTransition && (
          <BattleEntryTransition
            format={battle.format}
            leftFighters={entryLeftPreviews}
            rightFighters={entryRightPreviews}
            modeLabel={
              adventureCtx
                ? `冒險遠征 · 第 ${adventureCtx.stageIndex + 1}/${adventureCtx.totalStages} 關`
                : isOnline
                  ? '線上即時對決'
                  : matchMode === 'AI'
                    ? '單人對戰電腦'
                    : '雙人本地決鬥'
            }
            stageTitle={adventureCtx ? adventureCtx.stageName : '劍道決鬥競技場'}
            climateHeadline={getClimateHeadline(battle.climate)}
            speedMultiplier={effectiveBattleSpeed}
            onComplete={handleCompleteEntryTransition}
          />
        )}
      </AnimatePresence>

      {/* Arena-Wide Expanding Light-Blue Glowing Domain Atmosphere for Akatsuki's 「心一合天」 */}
      <AnimatePresence>
        {akatsukiEdgeCharge?.variant === 'shiniten' && (
          <motion.div
            key={`arena-shiniten-domain-${akatsukiEdgeCharge.id}-${akatsukiEdgeCharge.phase}`}
            initial={{ opacity: 0 }}
            animate={
              akatsukiEdgeCharge.phase === 'charging'
                ? { opacity: [0, 0.72, 0.9] }
                : { opacity: [0.85, 0.65, 0] }
            }
            exit={{ opacity: 0 }}
            transition={{
              duration: (akatsukiEdgeCharge.phase === 'charging' ? 1.45 : 1.12) / effectiveBattleSpeed,
              ease: 'easeOut',
            }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
          >
            <motion.div
              initial={{ scale: 0.25, opacity: 0.2 }}
              animate={{ scale: [0.25, 1.05, 1.4], opacity: [0.35, 0.85, 0] }}
              transition={{
                duration: (akatsukiEdgeCharge.phase === 'charging' ? 1.45 : 1.12) / effectiveBattleSpeed,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="absolute top-1/2 -translate-y-1/2 w-[92vw] max-w-[1100px] h-[540px] rounded-full blur-2xl"
              style={{
                left: akatsukiEdgeCharge.side === 'left' ? '-12vw' : 'auto',
                right: akatsukiEdgeCharge.side === 'right' ? '-12vw' : 'auto',
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(224,242,254,0.48) 0%, rgba(125,211,252,0.34) 44%, rgba(56,189,248,0.16) 72%, transparent 88%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Arena-Wide Seismic Tremor Shockwave & Fissure Burst for Sotetsu's 「泰山壓頂」 Stage 3 */}
      <AnimatePresence>
        {sotetsuBattlefieldQuake && (
          <motion.div
            key={`arena-sotetsu-quake-${sotetsuBattlefieldQuake.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0.85, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.05 / effectiveBattleSpeed, times: [0, 0.08, 0.55, 1], ease: 'easeOut' }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            {/* Initial heavy impact dust & pressure flash */}
            <motion.div
              initial={{ opacity: 0.72, scale: 0.6 }}
              animate={{ opacity: [0.75, 0.45, 0], scale: [0.6, 1.12, 1.38] }}
              transition={{ duration: 0.95 / effectiveBattleSpeed, ease: 'easeOut' }}
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at 50% 58%, rgba(226,232,240,0.42) 0%, rgba(148,163,184,0.28) 38%, rgba(15,23,42,0.18) 72%, transparent 92%)',
              }}
            />

            {/* Twin expanding tectonic shockwave rings */}
            {[0, 1].map((ringIdx) => (
              <motion.div
                key={`sot-quake-ring-${ringIdx}`}
                initial={{ opacity: 0.92, scale: 0.12 }}
                animate={{ opacity: [0.92, 0.6, 0], scale: [0.12, 1.25, 2.35] }}
                transition={{
                  duration: 0.92 / effectiveBattleSpeed,
                  delay: (ringIdx * 0.14) / effectiveBattleSpeed,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute left-1/2 top-[56%] -translate-x-1/2 -translate-y-1/2 w-[78vw] max-w-[960px] h-[300px] rounded-full border-4 border-sky-200/75"
                style={{
                  boxShadow:
                    '0 0 28px rgba(186,230,253,0.75), inset 0 0 22px rgba(148,163,184,0.45)',
                }}
              />
            ))}

            {/* Horizon ground fissure crack lines radiating from center impact */}
            <svg
              viewBox="0 0 1200 400"
              preserveAspectRatio="none"
              className="absolute inset-x-0 bottom-[14%] h-[36vh] w-full opacity-80"
            >
              <motion.path
                d="M600,200 L480,232 L365,214 L220,258 L80,244 M600,200 L725,228 L860,205 L995,252 L1130,236 M600,200 L545,278 L460,348 M600,200 L665,286 L755,358 M600,200 L580,140 L520,88 M600,200 L635,134 L705,82"
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.95 }}
                animate={{ pathLength: [0, 1, 1], opacity: [0.95, 0.85, 0] }}
                transition={{ duration: 0.98 / effectiveBattleSpeed, times: [0, 0.25, 1], ease: 'easeOut' }}
                style={{ filter: 'drop-shadow(0 0 8px rgba(125,211,252,0.9))' }}
              />
            </svg>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Arena-Wide Pale-Green Wind of Life Sweeping Across the Battlefield for Manas's 「森意徐風吹盡天涯」 Stage 3 */}
      <AnimatePresence>
        {manasLifeWindSweep && (
          <motion.div
            key={`arena-manas-life-wind-${manasLifeWindSweep.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.96, 0.88, 0] }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 1.16 / effectiveBattleSpeed,
              times: [0, 0.1, 0.65, 1],
              ease: 'easeOut',
            }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            {/* Soft pale-green emerald life wash sweeping from caster side across the entire battlefield */}
            <motion.div
              initial={{
                x: manasLifeWindSweep.side === 'left' ? '-55vw' : '55vw',
                opacity: 0.15,
              }}
              animate={{
                x: manasLifeWindSweep.side === 'left' ? ['-55vw', '0vw', '48vw'] : ['55vw', '0vw', '-48vw'],
                opacity: [0.15, 0.82, 0],
              }}
              transition={{ duration: 1.14 / effectiveBattleSpeed, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(167,243,208,0.22) 22%, rgba(134,239,172,0.44) 50%, rgba(110,231,183,0.24) 78%, transparent 100%)',
              }}
            />

            {/* Flowing pale-green luminous Wind of Life ribbons */}
            {!prefersReducedMotion && (
              <svg
                viewBox="0 0 1440 720"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full"
              >
                {[
                  {
                    d:
                      manasLifeWindSweep.side === 'left'
                        ? 'M-120,240 C260,120 620,340 1020,180 C1240,95 1420,210 1580,165'
                        : 'M1560,240 C1180,120 820,340 420,180 C200,95 20,210 -140,165',
                    stroke: '#A7F3D0',
                    width: 14,
                    delay: 0,
                  },
                  {
                    d:
                      manasLifeWindSweep.side === 'left'
                        ? 'M-140,390 C220,290 610,480 990,320 C1230,220 1410,360 1580,310'
                        : 'M1580,390 C1220,290 830,480 450,320 C210,220 30,360 -140,310',
                    stroke: '#86EFAC',
                    width: 18,
                    delay: 0.08,
                  },
                  {
                    d:
                      manasLifeWindSweep.side === 'left'
                        ? 'M-120,530 C280,450 670,610 1060,465 C1270,385 1430,500 1590,450'
                        : 'M1560,530 C1160,450 770,610 380,465 C170,385 10,500 -150,450',
                    stroke: '#6EE7B7',
                    width: 12,
                    delay: 0.14,
                  },
                ].map((ribbon, idx) => (
                  <motion.path
                    key={`manas-wind-ribbon-${idx}`}
                    d={ribbon.d}
                    fill="none"
                    stroke={ribbon.stroke}
                    strokeWidth={ribbon.width}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, pathOffset: 0, opacity: 0.95 }}
                    animate={{
                      pathLength: [0.05, 0.58, 0.2],
                      pathOffset: [0, 0.42, 1],
                      opacity: [0.9, 0.95, 0],
                    }}
                    transition={{
                      duration: 1.06 / effectiveBattleSpeed,
                      delay: ribbon.delay / effectiveBattleSpeed,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ filter: 'drop-shadow(0 0 14px rgba(134,239,172,0.85))' }}
                  />
                ))}
              </svg>
            )}

            {/* Drifting pale-green leaves & healing breeze sparkles sweeping across the entire arena */}
            {!prefersReducedMotion &&
              Array.from({ length: 16 }, (_, i) => {
                const topPct = 14 + ((i * 19) % 72);
                const sweepFromLeft = manasLifeWindSweep.side === 'left';
                return (
                  <motion.div
                    key={`manas-arena-leaf-${i}`}
                    initial={{
                      x: sweepFromLeft ? '-8vw' : '108vw',
                      y: 0,
                      opacity: 0,
                      rotate: 0,
                      scale: 0.75,
                    }}
                    animate={{
                      x: sweepFromLeft ? '108vw' : '-8vw',
                      y: [0, (i % 2 === 0 ? -36 : 32), (i % 2 === 0 ? 18 : -24)],
                      opacity: [0, 0.92, 0.85, 0],
                      rotate: sweepFromLeft ? [0, 180, 340] : [0, -180, -340],
                      scale: [0.75, 1.15, 0.9],
                    }}
                    transition={{
                      duration: (0.94 + (i % 4) * 0.07) / effectiveBattleSpeed,
                      delay: ((i % 6) * 0.06) / effectiveBattleSpeed,
                      ease: 'easeOut',
                    }}
                    className="absolute rounded-full"
                    style={{
                      top: `${topPct}%`,
                      width: i % 3 === 0 ? '18px' : '12px',
                      height: i % 3 === 0 ? '8px' : '12px',
                      backgroundColor: i % 2 === 0 ? '#A7F3D0' : '#86EFAC',
                      boxShadow: '0 0 14px rgba(134,239,172,0.92)',
                    }}
                  />
                );
              })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Arena-Wide Blue Ghost-Fire Sweep Across the Entire Screen for Endarat's Hell-Deck Transformation Stage 3 */}
      <AnimatePresence>
        {endaratGhostFireSweep && (
          <motion.div
            key={`arena-endarat-ghost-fire-${endaratGhostFireSweep.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.98, 0.9, 0] }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 1.22 / effectiveBattleSpeed,
              times: [0, 0.08, 0.65, 1],
              ease: 'easeOut',
            }}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            {/* Full-screen spectral azure/midnight ghost-fire atmosphere flash */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0.72, 0.45, 0] }}
              transition={{ duration: 1.2 / effectiveBattleSpeed, ease: 'easeOut' }}
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(15,23,42,0.18) 25%, rgba(30,64,175,0.42) 68%, rgba(56,189,248,0.58) 100%)',
              }}
            />

            {/* Billowing blue ghost-fire curtain sweeping across the whole viewport */}
            <motion.div
              initial={{
                x: endaratGhostFireSweep.side === 'left' ? '-62vw' : '62vw',
                opacity: 0.25,
              }}
              animate={{
                x:
                  endaratGhostFireSweep.side === 'left'
                    ? ['-62vw', '0vw', '55vw']
                    : ['62vw', '0vw', '-55vw'],
                opacity: [0.25, 0.9, 0],
              }}
              transition={{ duration: 1.18 / effectiveBattleSpeed, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(37,99,235,0.34) 20%, rgba(56,189,248,0.58) 50%, rgba(186,230,253,0.36) 78%, transparent 100%)',
              }}
            />

            {/* Flowing spectral blue flame ribbons */}
            {!prefersReducedMotion && (
              <svg
                viewBox="0 0 1440 720"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full"
              >
                {[
                  {
                    d:
                      endaratGhostFireSweep.side === 'left'
                        ? 'M-140,200 C260,80 620,310 1040,150 C1250,70 1420,190 1590,140'
                        : 'M1580,200 C1180,80 820,310 400,150 C190,70 20,190 -150,140',
                    stroke: '#BAE6FD',
                    width: 16,
                    delay: 0,
                  },
                  {
                    d:
                      endaratGhostFireSweep.side === 'left'
                        ? 'M-150,370 C240,250 610,460 1000,300 C1230,210 1420,340 1590,290'
                        : 'M1590,370 C1200,250 830,460 440,300 C210,210 20,340 -150,290',
                    stroke: '#38BDF8',
                    width: 22,
                    delay: 0.07,
                  },
                  {
                    d:
                      endaratGhostFireSweep.side === 'left'
                        ? 'M-140,540 C280,430 670,610 1060,460 C1270,380 1430,500 1590,450'
                        : 'M1580,540 C1160,430 770,610 380,460 C170,380 10,500 -150,450',
                    stroke: '#2563EB',
                    width: 15,
                    delay: 0.13,
                  },
                ].map((ribbon, idx) => (
                  <motion.path
                    key={`endarat-ghost-ribbon-${idx}`}
                    d={ribbon.d}
                    fill="none"
                    stroke={ribbon.stroke}
                    strokeWidth={ribbon.width}
                    strokeLinecap="round"
                    initial={{ pathLength: 0, pathOffset: 0, opacity: 0.95 }}
                    animate={{
                      pathLength: [0.06, 0.62, 0.22],
                      pathOffset: [0, 0.44, 1],
                      opacity: [0.92, 0.98, 0],
                    }}
                    transition={{
                      duration: 1.1 / effectiveBattleSpeed,
                      delay: ribbon.delay / effectiveBattleSpeed,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{ filter: 'drop-shadow(0 0 18px rgba(56,189,248,0.94))' }}
                  />
                ))}
              </svg>
            )}

            {/* 22 surging teardrop blue ghost-fire wisps sweeping full-screen */}
            {!prefersReducedMotion &&
              Array.from({ length: 22 }, (_, i) => {
                const topPct = 8 + ((i * 17) % 80);
                const sweepFromLeft = endaratGhostFireSweep.side === 'left';
                const fill = i % 3 === 0 ? '#7DD3FC' : i % 2 === 0 ? '#38BDF8' : '#3B82F6';
                return (
                  <motion.svg
                    key={`endarat-arena-wisp-${i}`}
                    viewBox="0 0 24 36"
                    initial={{
                      x: sweepFromLeft ? '-10vw' : '110vw',
                      y: 0,
                      opacity: 0,
                      scale: 0.8,
                      rotate: sweepFromLeft ? 72 : -72,
                    }}
                    animate={{
                      x: sweepFromLeft ? '110vw' : '-10vw',
                      y: [0, (i % 2 === 0 ? -42 : 38), (i % 2 === 0 ? 22 : -26)],
                      opacity: [0, 0.98, 0.9, 0],
                      scale: [0.8, 1.38, 0.9],
                    }}
                    transition={{
                      duration: (0.94 + (i % 4) * 0.07) / effectiveBattleSpeed,
                      delay: ((i % 6) * 0.05) / effectiveBattleSpeed,
                      ease: 'easeOut',
                    }}
                    className="absolute"
                    style={{
                      top: `${topPct}%`,
                      width: i % 3 === 0 ? '34px' : '24px',
                      height: i % 3 === 0 ? '50px' : '36px',
                      filter: `drop-shadow(0 0 16px ${fill})`,
                    }}
                  >
                    <path
                      d="M12,2 C15,10 21,16 21,23 C21,29 17,34 12,34 C7,34 3,29 3,23 C3,16 9,10 12,2 Z"
                      fill={fill}
                    />
                    <path
                      d="M12,11 C14,16 17,19 17,24 C17,28 14.8,31 12,31 C9.2,31 7,28 7,24 C7,19 10,16 12,11 Z"
                      fill="#F0F9FF"
                    />
                  </motion.svg>
                );
              })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top HUD Bar */}
      <header
        className={`w-full max-w-[1680px] mx-auto px-4 sm:px-6 phone-landscape:px-3 py-2.5 phone-landscape:py-1 flex items-center justify-between gap-3 phone-landscape:gap-2 border-b backdrop-blur-sm transition-colors duration-700 ${
          isStormClimate(battle.climate)
            ? 'border-cyan-400/30 bg-[#081322]/78'
            : isBlazingSun(battle.climate)
              ? 'border-orange-400/30 bg-[#1b0e08]/76'
              : isRainClimate(battle.climate)
                ? 'border-sky-400/25 bg-[#09131f]/75'
                : isEternalNight(battle.climate)
                  ? 'border-violet-400/25 bg-[#120b1f]/78'
                  : isFullMoon(battle.climate)
                    ? 'border-sky-200/20 bg-[#0b1120]/74'
                    : 'border-white/10 bg-[#0B0E14]/70'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 phone-landscape:gap-2 min-w-0 flex-wrap">
          <span className="font-display font-bold text-lg phone-landscape:text-sm text-[#F4F1EA] whitespace-nowrap shrink-0">
            {adventureCtx
              ? `冒險第 ${adventureCtx.stageIndex + 1}/${adventureCtx.totalStages} 關 · ${adventureCtx.stageName}`
              : `刃鳴決鬥 · ${battle.format}`}
          </span>
          <span className="text-xs phone-landscape:text-[11px] text-[#94A3B8] font-mono-num whitespace-nowrap shrink-0">
            第 {battle.round} 回合
          </span>
          <ClimateHudBar
            climate={battle.climate}
            fighters={battle.fighters}
            format={battle.format}
            round={battle.round}
            onOpenClimateCompendium={() => {
              setCompendiumTab('climates');
              setShowCompendiumModal(true);
            }}
          />
          {isOnline && onlineCtx && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs phone-landscape:text-[11px] font-mono-num text-[#F5C563] whitespace-nowrap shrink-0">
              {onlineCtx.connectionStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-[#EF4444]" aria-hidden="true" />
              )}
              <span>
                房號 {onlineCtx.room.roomCode}（你：{onlineCtx.yourSide === 'left' ? '左方' : '右方'}）
              </span>
              {onlineCtx.connectionStatus === 'connected' && onlineCtx.latencyMs !== null && (
                <span className="text-[#94A3B8]">· {onlineCtx.latencyMs}ms</span>
              )}
            </span>
          )}
        </div>

        <div className="hidden md:flex phone-landscape:hidden items-center gap-3 text-xs whitespace-nowrap">
          <span className="font-bold text-[#F5C563]">
            {battle.activeSide === 'left' ? '左方' : '右方'}「{activeFighter.name}」行動
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="font-mono-num text-[#CBD5E1]">
            剩餘出牌 {battle.actionsRemaining}/{battle.actionsTotalThisTurn}
          </span>
          {!battle.winner && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              {turnTimerEnabled ? (
                <span
                  className={`inline-flex items-center gap-1 font-mono-num tabular-nums px-2 py-0.5 rounded border ${
                    turnSecondsLeft <= 5
                      ? 'bg-[#7F1D1D]/80 border-[#F87171]/75 text-[#FECACA] animate-pulse'
                      : 'bg-[#0D1118]/85 border-white/15 text-[#FDE68A]'
                  }`}
                  title="計時秒：每次出牌輪次限時 15 秒，超時隨機丟棄 1 張手牌"
                >
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  計時秒 {turnSecondsLeft}s
                </span>
              ) : (
                <span className="text-[#94A3B8]">不限時出牌</span>
              )}
            </>
          )}
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="text-[#FCA5A5]">鎖定：{activeTarget.name}</span>
          {speedRatioMsg && (
            <>
              <span aria-hidden="true" className="text-[#475569]">·</span>
              <span className="font-mono-num text-[#34D399]">{speedRatioMsg}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 phone-landscape:gap-1 shrink-0">
          {adventureCtx && (
            <>
              <button
                type="button"
                onClick={handleToggleAdventureSpeed}
                aria-pressed={adventureBattleSpeed === 2}
                className={`inline-flex items-center gap-1.5 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  adventureBattleSpeed === 2
                    ? 'bg-[#854D0E]/65 border-[#FACC15]/70 text-[#FEF08A]'
                    : 'border-white/10 text-[#CBD5E1] hover:text-white hover:bg-white/10'
                }`}
                title="切換冒險模式戰鬥動畫與出牌速度（1x / 2x）"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline phone-landscape:hidden">戰鬥速度</span>
                <span className="font-mono-num tabular-nums font-bold">
                  {adventureBattleSpeed}x
                </span>
              </button>
              <button
                type="button"
                onClick={handleToggleAdventureSkipUltimates}
                aria-pressed={adventureSkipUltimates}
                className={`inline-flex items-center gap-1.5 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                  adventureSkipUltimates
                    ? 'bg-[#854D0E]/65 border-[#FACC15]/70 text-[#FEF08A]'
                    : 'border-white/10 text-[#CBD5E1] hover:text-white hover:bg-white/10'
                }`}
                title="冒險模式自動跳過所有奧義／覺醒動畫（開啟後不播放動畫並直接結算效果）"
              >
                <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline phone-landscape:hidden">
                  {adventureSkipUltimates ? '跳過奧義：開' : '跳過奧義：關'}
                </span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() =>
              setCardDetailMode((prev) => (prev === 'detailed' ? 'concise' : 'detailed'))
            }
            className={`inline-flex items-center gap-1.5 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              cardDetailMode === 'concise'
                ? 'bg-[#0C4A6E]/55 text-[#BAE6FD] border border-[#38BDF8]/50'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
            }`}
            title="切換牌面敘述模式：詳細（含數值）／簡略（移除數值）"
          >
            <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline phone-landscape:hidden">
              {cardDetailMode === 'concise' ? '牌面：簡略' : '牌面：詳細'}
            </span>
          </button>

          {/* Opponent hand cards are never rendered on screen */}

          <button
            type="button"
            onClick={() => {
              setCompendiumTab('characters');
              setCompendiumCharId(activeFighter.charId);
              setShowCompendiumModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title="隨時查看所有角色、牌組與氣候圖鑑"
          >
            <Library className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline phone-landscape:hidden">圖鑑</span>
          </button>

          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="inline-flex items-center gap-1.5 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs text-[#CBD5E1] hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline phone-landscape:hidden">規則</span>
          </button>

          <button
            type="button"
            onClick={toggleBgm}
            aria-pressed={!effectiveBgmMuted && !effectiveMuted}
            className={`inline-flex items-center gap-1 px-2.5 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1 rounded-md text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              effectiveBgmMuted || effectiveMuted
                ? 'text-[#64748B] hover:text-white hover:bg-white/10'
                : 'text-[#F5C563] hover:bg-white/10'
            }`}
            title={effectiveBgmMuted || effectiveMuted ? '開啟背景音樂' : '靜音背景音樂'}
          >
            <Music className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline phone-landscape:hidden">
              {effectiveBgmMuted || effectiveMuted
                ? '音樂靜音'
                : battle.winner
                  ? '道場雅樂'
                  : '對決樂曲'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={effectiveMuted}
            className={`p-1.5 rounded-md transition-colors cursor-pointer ${
              effectiveMuted
                ? 'text-[#F87171] hover:text-white hover:bg-white/10'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
            }`}
            aria-label={effectiveMuted ? '開啟全部音效' : '全部靜音'}
            title={effectiveMuted ? '開啟全部音效' : '全部靜音'}
          >
            {effectiveMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <AudioSettingsControl compact />

          <button
            type="button"
            onClick={() => {
              if (adventureCtx) {
                if (battle.winner) {
                  adventureCtx.onFinishStageBattle(battle.winner, battle.round);
                  return;
                }
                if (confirmBackToSelect) {
                  setConfirmBackToSelect(false);
                  adventureCtx.onAbortAdventure(battle.round);
                } else {
                  setConfirmBackToSelect(true);
                  if (confirmBackTimerRef.current !== null) {
                    window.clearTimeout(confirmBackTimerRef.current);
                  }
                  confirmBackTimerRef.current = window.setTimeout(() => {
                    setConfirmBackToSelect(false);
                    confirmBackTimerRef.current = null;
                  }, 3000);
                }
                return;
              }
              if (!isOnline || !onlineCtx) {
                onBackToSelect();
                return;
              }
              if (battle.winner || confirmBackToSelect) {
                setConfirmBackToSelect(false);
                onlineCtx.onBackToSelect();
              } else {
                setConfirmBackToSelect(true);
                if (confirmBackTimerRef.current !== null) {
                  window.clearTimeout(confirmBackTimerRef.current);
                }
                confirmBackTimerRef.current = window.setTimeout(() => {
                  setConfirmBackToSelect(false);
                  confirmBackTimerRef.current = null;
                }, 3000);
              }
            }}
            className={`inline-flex items-center gap-1 px-3 phone-landscape:px-2 py-1.5 phone-landscape:py-1 rounded-md text-xs phone-landscape:text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              confirmBackToSelect
                ? 'bg-[#C83E37] hover:bg-[#D94A43] text-white'
                : 'bg-white/10 hover:bg-white/20 text-[#F4F1EA]'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {adventureCtx
              ? confirmBackToSelect
                ? '再點一次退出並紀錄排行'
                : '退出本關戰役'
              : isOnline
                ? confirmBackToSelect
                  ? '再點一次返回大廳'
                  : '回大廳重選'
                : '重選隊伍'}
          </button>
        </div>
      </header>

      {/* Connection / Reconnect / Notice Banner if applicable */}
      {isOnline &&
        onlineCtx &&
        (onlineCtx.connectionStatus !== 'connected' ||
          opponentDisconnected ||
          onlineCtx.errorMsg ||
          onlineCtx.noticeMsg) && (
          <div className="bg-[#7F1D1D]/85 border-b border-[#EF4444]/40 px-4 py-1.5 flex flex-wrap items-center justify-center gap-3 text-xs font-medium text-[#FEE2E2]">
            {onlineCtx.connectionStatus !== 'connected' ? (
              <>
                <span>網路連線中斷，正在嘗試自動重新連線…</span>
                <button
                  type="button"
                  onClick={onlineCtx.onForceReconnect}
                  className="px-2.5 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer"
                >
                  立即重連
                </button>
              </>
            ) : opponentDisconnected ? (
              <span>對手裝置暫時斷線，等待對手自動連回房間…</span>
            ) : onlineCtx.errorMsg ? (
              <>
                <span>{onlineCtx.errorMsg}</span>
                <button
                  type="button"
                  onClick={onlineCtx.onClearError}
                  className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                >
                  關閉
                </button>
              </>
            ) : (
              <span>{onlineCtx.noticeMsg}</span>
            )}
          </div>
        )}

      {/* Opponent Online Ailan Daylily Imprisonment Waiting Banner */}
      {isWaitingOnOpponentOnlineImprison && pendingImprisonAilanFighter && (
        <div className="bg-[#4C0519]/85 border-b border-[#FB7185]/45 px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-medium text-[#FFE4E6]">
          <Lock className="w-3.5 h-3.5 text-[#FB7185]" aria-hidden="true" />
          <span>
            對手「{pendingImprisonAilanFighter.name}」正在選擇【日光蘭之境】的禁錮目標…
          </span>
        </div>
      )}

      {/* Opponent Online Future Vision Waiting Banner */}
      {isWaitingOnOpponentOnlineVision && pendingShulkFighter && (
        <div className="bg-[#0C4A6E]/80 border-b border-[#38BDF8]/45 px-4 py-1.5 flex items-center justify-center gap-2 text-xs font-medium text-[#E0F2FE]">
          <Eye className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
          <span>
            對手「{pendingShulkFighter.name}」正在發動【本源窺探】，等待指定目標與封鎖屬性…
          </span>
        </div>
      )}

      {/* Prominent Active Turn Banner */}
      {!battle.winner && (() => {
        const isLeftActing = battle.activeSide === 'left';
        const turnControlText =
          isOnline && onlineCtx
            ? onlineCtx.yourSide === battle.activeSide
              ? '輪到我方出牌'
              : '等待對手出牌'
            : battle.activeSide === 'right' && rightMode === 'AI'
              ? '電腦 AI 行動中'
              : battle.format === '2v2'
                ? isLeftActing
                  ? '玩家 1 陣營'
                  : '玩家 2 陣營'
                : isLeftActing
                  ? '左方玩家'
                  : '右方玩家';
        const activeRoleLabel = activeFighter.isSummon
          ? '召喚物'
          : battle.format === '2v2'
            ? activeFighter.slot === 0
              ? '前鋒'
              : '副將'
            : '主將';
        return (
          <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 phone-landscape:px-2.5 pt-2 phone-landscape:pt-1">
            <motion.div
              key={`turn_banner_${battle.round}_${battle.activeFighterId}_${battle.turnSequence}`}
              initial={prefersReducedMotion ? false : { opacity: 0.45, y: -6, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className={`relative overflow-hidden rounded-xl border px-4 py-2 sm:px-5 sm:py-2.5 phone-landscape:px-3 phone-landscape:py-1 flex flex-wrap items-center justify-between gap-3 phone-landscape:gap-2 shadow-lg backdrop-blur-md ${
                isLeftActing
                  ? 'bg-gradient-to-r from-[#0F1E36]/92 via-[#15243D]/90 to-[#0E1524]/90 border-[#60A5FA]/55'
                  : 'bg-gradient-to-r from-[#2D1119]/92 via-[#231422]/90 to-[#111520]/90 border-[#FB7185]/55'
              }`}
            >
              <div className="flex items-center gap-3 phone-landscape:gap-2 min-w-0">
                <div
                  className="w-9 h-10 sm:w-10 sm:h-11 phone-landscape:w-6 phone-landscape:h-7 rounded-lg overflow-hidden border shrink-0 bg-[#0B0E14]"
                  style={{ borderColor: activeFighter.accentColor }}
                >
                  <img
                    src={activeFighter.portraitUrl}
                    alt={activeFighter.name}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover object-top ${
                      !isLeftActing ? '-scale-x-100' : ''
                    }`}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] phone-landscape:hidden">
                    <span
                      className={`font-bold ${
                        isLeftActing ? 'text-[#93C5FD]' : 'text-[#FCA5A5]'
                      }`}
                    >
                      {isLeftActing ? '左方' : '右方'} · {activeRoleLabel}
                    </span>
                    <span aria-hidden="true" className="text-white/25">·</span>
                    <span className="text-[#CBD5E1] font-medium">{turnControlText}</span>
                    {battle.interruptedTurnContext !== null && (
                      <>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className="text-[#F87171] font-bold">惡神指引反擊</span>
                      </>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="font-display text-base sm:text-xl phone-landscape:text-sm font-black tracking-wide text-[#F4F1EA]">
                      輪到 <span className="text-[#F5C563]">【{activeFighter.name}】</span> 出牌
                    </span>
                    <span className="text-xs phone-landscape:text-[11px] text-[#CBD5E1] hidden sm:inline">
                      目標：<strong className="text-[#FCA5A5]">{activeTarget.name}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 sm:gap-3 phone-landscape:gap-1.5 font-mono-num text-xs phone-landscape:text-[11px] shrink-0">
                <span className="px-2.5 phone-landscape:px-2 py-1 phone-landscape:py-0.5 rounded-md bg-[#0B0E14]/80 border border-[#D4A853]/40 text-[#F5C563] font-bold tabular-nums">
                  剩餘 {battle.actionsRemaining}/{battle.actionsTotalThisTurn} 次
                </span>
                {turnTimerEnabled ? (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 phone-landscape:px-2 py-1 phone-landscape:py-0.5 rounded-md border font-bold tabular-nums ${
                      turnSecondsLeft <= 5
                        ? 'bg-[#7F1D1D]/85 border-[#F87171]/80 text-[#FECACA] animate-pulse'
                        : 'bg-[#0B0E14]/85 border-white/15 text-[#FDE68A]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5 phone-landscape:w-3 phone-landscape:h-3" aria-hidden="true" />
                    {turnSecondsLeft}s
                  </span>
                ) : (
                  <span className="px-2.5 phone-landscape:px-2 py-1 phone-landscape:py-0.5 rounded-md bg-[#0B0E14]/75 border border-white/15 text-[#94A3B8]">
                    不限時
                  </span>
                )}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* Main Arena Stage */}
      <main className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 phone-landscape:px-2.5 py-3 phone-landscape:py-1.5 flex-1 flex flex-col justify-between gap-3 phone-landscape:gap-1.5">
        {(() => {
          const matchLushadelas = getAllFighterIds(battle.format)
            .map((id) => battle.fighters[id])
            .filter((f) => f && f.charId === 'lushadela');
          if (matchLushadelas.length === 0) return null;
          const livingLushadelas = matchLushadelas.filter((f) => isFighterAlive(f));
          const rainActive = isRainClimate(battle.climate);
          const fullMoonActive = isFullMoon(battle.climate);
          const isLinkCharging = lushadelaPrayerCharge?.phase === 'charging';
          const anyPrayer = livingLushadelas.some((f) => f.lushadelaPrayerActive);
          const isOrnate = anyPrayer || isLinkCharging;
          const maxBoost = livingLushadelas.reduce(
            (mx, f) => Math.max(mx, f.lushadelaMoonBoostCount),
            0
          );
          const isDormant = livingLushadelas.length === 0;
          const fullMoonNote = fullMoonActive ? ' · 滿月+25%' : '';
          const rainNote = rainActive ? ' · 降雨減半50%' : '';
          const prayerPct = Math.round(80 * (fullMoonActive ? 1.25 : 1) * (rainActive ? 0.5 : 1) * 10) / 10;
          const statusText =
            livingLushadelas.length === 0
              ? '冷月長明 · 月陣餘輝'
              : anyPrayer
                ? `冷月長明 · 月神，吾向您祈求 ${prayerPct}% 連判中${fullMoonNote}${rainNote}`
                : isLinkCharging
                  ? `冷月長明 · 銀月共鳴連結中${fullMoonNote}${rainNote}`
                  : maxBoost > 0
                    ? `冷月長明 · 祭月增幅 +${maxBoost * 80}%${fullMoonNote}${rainNote}`
                    : rainActive
                      ? `冷月長明 · 陰雨微光運作中（50%效）${fullMoonNote}`
                      : `冷月長明 · 月之魔法陣展開${fullMoonNote}`;
          const mainStroke = rainActive
            ? isOrnate
              ? '#BAE6FD'
              : '#7DD3FC'
            : isOrnate
              ? '#F8FAFC'
              : fullMoonActive
                ? '#E0E7FF'
                : '#BAE6FD';
          const subStroke = rainActive
            ? '#93C5FD'
            : isOrnate
              ? '#E0E7FF'
              : '#C7D2FE';
          return (
            <div
              className="pointer-events-none select-none flex flex-col items-center justify-center -mt-1 -mb-1 relative z-20"
              aria-label="露夏德菈被動：月之魔法陣"
            >
              <div
                className={`relative flex items-center justify-center transition-all duration-500 ${
                  isOrnate
                    ? 'w-72 sm:w-96 md:w-[440px] phone-landscape:w-44 h-28 sm:h-32 md:h-[138px] phone-landscape:h-14'
                    : 'w-64 sm:w-80 md:w-[376px] phone-landscape:w-40 h-24 sm:h-28 md:h-[118px] phone-landscape:h-12'
                } ${isDormant ? 'opacity-45' : rainActive ? 'opacity-75' : 'opacity-100'}`}
              >
                {/* Celestial backdrop luminescence */}
                <div
                  className={`absolute inset-x-3 inset-y-0 rounded-full blur-xl transition-all duration-500 ${
                    rainActive
                      ? isOrnate
                        ? 'bg-[#38BDF8]/32'
                        : 'bg-[#38BDF8]/20'
                      : isOrnate
                        ? 'bg-[#E0E7FF]/45'
                        : fullMoonActive
                          ? 'bg-[#E0E7FF]/32'
                          : 'bg-[#BAE6FD]/26'
                  }`}
                />
                {isOrnate && (
                  <div
                    className="moon-circle-radiance absolute -inset-x-6 -inset-y-2 rounded-full blur-2xl"
                    style={{
                      background:
                        'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.42) 0%, rgba(224,231,255,0.28) 45%, rgba(129,140,248,0.12) 72%, transparent 90%)',
                    }}
                  />
                )}
                <svg
                  viewBox="0 0 360 140"
                  className="w-full h-full overflow-visible drop-shadow-[0_0_16px_rgba(186,230,253,0.42)]"
                  aria-hidden="true"
                >
                  <defs>
                    <radialGradient id="coldMoonHalo" cx="50%" cy="50%" r="50%">
                      <stop
                        offset="0%"
                        stopColor={rainActive ? '#BAE6FD' : '#FFFFFF'}
                        stopOpacity={isOrnate ? (rainActive ? '0.62' : '0.78') : rainActive ? '0.45' : '0.58'}
                      />
                      <stop
                        offset="52%"
                        stopColor={rainActive ? '#38BDF8' : '#E0E7FF'}
                        stopOpacity={isOrnate ? '0.32' : '0.24'}
                      />
                      <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  <ellipse
                    cx="180"
                    cy="70"
                    rx={isOrnate ? 168 : 148}
                    ry={isOrnate ? 60 : 52}
                    fill="url(#coldMoonHalo)"
                  />

                  {/* Ornate celestial crown rays when 「月神，吾向您祈求」 is active */}
                  {isOrnate && (
                    <g opacity="0.92" className="moon-circle-radiance">
                      <ellipse
                        cx="180"
                        cy="70"
                        rx="158"
                        ry="52"
                        fill="none"
                        stroke="#FFFFFF"
                        strokeOpacity="0.45"
                        strokeWidth="1.2"
                        strokeDasharray="2 5"
                      />
                      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
                        const rad = (deg * Math.PI) / 180;
                        const x1 = 180 + Math.cos(rad) * 124;
                        const y1 = 70 + Math.sin(rad) * 44;
                        const x2 = 180 + Math.cos(rad) * 164;
                        const y2 = 70 + Math.sin(rad) * 58;
                        return (
                          <line
                            key={`ornate-ray-${deg}`}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="#F8FAFC"
                            strokeOpacity={deg % 60 === 0 ? '0.85' : '0.48'}
                            strokeWidth={deg % 60 === 0 ? '1.6' : '1'}
                          />
                        );
                      })}
                    </g>
                  )}

                  <g transform="translate(180 70) scale(1, 0.41)">
                    {/* Outer primary circle */}
                    <circle
                      cx="0"
                      cy="0"
                      r={isOrnate ? 142 : 128}
                      fill="none"
                      stroke={mainStroke}
                      strokeOpacity={isOrnate ? '0.96' : '0.82'}
                      strokeWidth={isOrnate ? '2.4' : '1.8'}
                      strokeDasharray={isOrnate ? '10 5 3 5' : '8 5'}
                      className={isOrnate ? 'moon-circle-spin-fast' : 'moon-circle-spin-cw'}
                    />

                    {/* Middle celestial graduation ring */}
                    <circle
                      cx="0"
                      cy="0"
                      r={isOrnate ? 124 : 110}
                      fill="none"
                      stroke={subStroke}
                      strokeOpacity={isOrnate ? '0.9' : '0.68'}
                      strokeWidth={isOrnate ? '1.8' : '1.3'}
                    />

                    {/* Extra ornate filigree ring + 12 lunar crown nodes during prayer */}
                    {isOrnate && (
                      <g className="moon-circle-spin-ccw-fast">
                        <circle
                          cx="0"
                          cy="0"
                          r="133"
                          fill="none"
                          stroke="#BAE6FD"
                          strokeOpacity="0.72"
                          strokeWidth="1.2"
                        />
                        <polygon
                          points="0,-134 32,-32 134,0 32,32 0,134 -32,32 -134,0 -32,-32"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeOpacity="0.78"
                          strokeWidth="1.35"
                        />
                        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                          const r = (deg * Math.PI) / 180;
                          const cx = Math.cos(r) * 133;
                          const cy = Math.sin(r) * 133;
                          return (
                            <circle
                              key={`ornate-node-${deg}`}
                              cx={cx}
                              cy={cy}
                              r={deg % 90 === 0 ? 5.2 : 3.6}
                              fill={deg % 90 === 0 ? '#FFFFFF' : '#BAE6FD'}
                            />
                          );
                        })}
                      </g>
                    )}

                    {/* Rotating sacred hexagram & rune vertices */}
                    <g
                      className={isOrnate ? 'moon-circle-spin-fast' : 'moon-circle-spin-ccw'}
                      stroke={subStroke}
                      strokeOpacity={isOrnate ? '0.95' : '0.78'}
                      strokeWidth={isOrnate ? '1.75' : '1.35'}
                      fill="none"
                    >
                      <polygon points="0,-106 92,53 -92,53" />
                      <polygon points="0,106 92,-53 -92,-53" />
                      <circle cx="0" cy="0" r="56" strokeOpacity={isOrnate ? '0.85' : '0.52'} />
                      <circle cx="0" cy="-106" r={isOrnate ? 5.2 : 4} fill={rainActive ? '#BAE6FD' : '#FFFFFF'} />
                      <circle cx="92" cy="53" r={isOrnate ? 4.4 : 3.4} fill={rainActive ? '#7DD3FC' : '#BAE6FD'} />
                      <circle cx="-92" cy="53" r={isOrnate ? 4.4 : 3.4} fill={rainActive ? '#7DD3FC' : '#BAE6FD'} />
                      <circle cx="0" cy="106" r={isOrnate ? 5.2 : 4} fill={rainActive ? '#BAE6FD' : '#FFFFFF'} />
                      <circle cx="92" cy="-53" r={isOrnate ? 4.4 : 3.4} fill={rainActive ? '#7DD3FC' : '#BAE6FD'} />
                      <circle cx="-92" cy="-53" r={isOrnate ? 4.4 : 3.4} fill={rainActive ? '#7DD3FC' : '#BAE6FD'} />
                    </g>
                  </g>

                  {/* Center breathing lunar emblem */}
                  <g
                    className={isOrnate ? 'moon-circle-radiance' : 'moon-circle-breathe'}
                    transform="translate(180 64)"
                  >
                    {isOrnate && (
                      <>
                        <circle
                          cx="0"
                          cy="2"
                          r="27"
                          fill="none"
                          stroke="#E0E7FF"
                          strokeOpacity="0.88"
                          strokeWidth="1.6"
                          strokeDasharray="3 3"
                        />
                        <circle
                          cx="0"
                          cy="2"
                          r="20"
                          fill="#FFFFFF"
                          fillOpacity="0.22"
                        />
                      </>
                    )}
                    <path
                      d="M -6 -21 A 23 23 0 1 0 17 15 A 17.5 17.5 0 1 1 -6 -21 Z"
                      fill={rainActive ? '#BAE6FD' : '#F8FAFC'}
                      fillOpacity={rainActive ? 0.85 : 0.98}
                    />
                    {(isOrnate || fullMoonActive) && (
                      <polygon
                        points="12,-14 14.2,-8.8 19.5,-6.5 14.2,-4.2 12,1 9.8,-4.2 4.5,-6.5 9.8,-8.8"
                        fill={rainActive ? '#BAE6FD' : '#FFFFFF'}
                      />
                    )}
                  </g>
                </svg>
              </div>
              <div
                className={`text-xs font-display tracking-wider leading-none -mt-0.5 ${
                  rainActive
                    ? isOrnate
                      ? 'text-[#BAE6FD] font-bold'
                      : 'text-[#7DD3FC]'
                    : livingLushadelas.length === 0
                      ? 'text-[#94A3B8]/80'
                      : isOrnate
                        ? 'text-[#F8FAFC] font-bold drop-shadow-[0_0_8px_rgba(224,231,255,0.8)]'
                        : fullMoonActive
                          ? 'text-[#E0E7FF] font-semibold'
                          : 'text-[#BAE6FD]'
                }`}
              >
                {statusText}
              </div>
            </div>
          );
        })()}
        <div className="grid grid-cols-1 items-center gap-3.5 lg:grid-cols-[348px_1fr_348px] lg:gap-5 phone-landscape:grid-cols-[minmax(190px,1fr)_minmax(150px,0.82fr)_minmax(190px,1fr)] phone-landscape:gap-2 phone-landscape:items-start">
          {/* Left Team */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -36 }}
            animate={
              isIntroPending
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: -36 }
                : { opacity: 1, x: 0 }
            }
            transition={{
              duration: (prefersReducedMotion ? 0.2 : 0.48) / effectiveBattleSpeed,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-center lg:items-start phone-landscape:items-stretch gap-2.5 phone-landscape:gap-1.5"
          >
            {getOrderedTeamFighterIds(battle, 'left').map((fid) => {
              const p = battle.fighters[fid];
              const canTarget =
                selectableTargetSide === 'left' && isCombatantSelectableAsEnemyTarget(battle, p);
              const canAllyTarget = leftIdiyasCanSelectAlly && isFighterTargetable(p);
              const hit = hitFighters[fid] ?? ZERO_HIT_STATE;
              return (
                <div key={fid} className="relative w-full max-w-[330px] phone-landscape:max-w-none">
                  <FighterStageCard
                    player={p}
                    opponent={getCombatant(battle, rightTargetId) ?? battle.fighters.right_0}
                    currentRound={battle.round}
                    slotLabel={battle.format === '1v1' ? '左方' : p.slot === 0 ? '前鋒' : '副將'}
                    isActiveTurn={battle.activeFighterId === fid && !battle.winner}
                    actionsRemaining={battle.actionsRemaining}
                    actionsTotal={battle.actionsTotalThisTurn}
                    floatingEffects={floatingEffects.filter((f) => f.fighterId === fid)}
                    combatVfx={fighterCombatVfx[fid] ?? ZERO_COMBAT_VFX}
                    actionAnim={actionAnim?.fighterId === fid ? actionAnim.type : 'idle'}
                    actionCardDefId={actionAnim?.fighterId === fid ? actionAnim.cardDefId : undefined}
                    isHitAnimating={hit.active}
                    hitIsParry={hit.isParry}
                    animSeq={animSeq}
                    controlLabel={
                      isOnline && onlineCtx
                        ? onlineCtx.yourSide === 'left'
                          ? '我方'
                          : '對手'
                        : '玩家 1'
                    }
                    isTargetSelected={displayedTargetHighlight === fid}
                    canSelectAsTarget={canTarget}
                    onSelectTarget={canTarget ? () => handleSelectTarget('right', fid) : undefined}
                    isAllyTargetSelected={leftIdiyasCanSelectAlly && leftAllyTargetId === fid}
                    canSelectAsAllyTarget={canAllyTarget}
                    onSelectAllyTarget={
                      canAllyTarget ? () => handleSelectAllyTarget('left', fid) : undefined
                    }
                    climate={battle.climate}
                    isLiUltimateCharging={liUltimateCharge?.fighterId === fid}
                    akatsukiEdgePhase={
                      akatsukiEdgeCharge?.fighterId === fid ? akatsukiEdgeCharge.phase : null
                    }
                    akatsukiCinematicVariant={
                      akatsukiEdgeCharge?.fighterId === fid ? akatsukiEdgeCharge.variant : null
                    }
                    yuyuchenInfinitePhase={
                      yuyuchenInfiniteCharge?.fighterId === fid ? yuyuchenInfiniteCharge.phase : null
                    }
                    vaChaosTransformPhase={
                      vaChaosTransformCharge?.fighterId === fid ? vaChaosTransformCharge.phase : null
                    }
                    vaOrderReturnPhase={
                      vaOrderReturnCharge?.fighterId === fid ? vaOrderReturnCharge.phase : null
                    }
                    sotetsuMountainCharging={sotetsuMountainCharge?.fighterId === fid}
                    luoluoweiDelusionPhase={
                      luoluoweiDelusionCharge?.fighterId === fid ? luoluoweiDelusionCharge.phase : null
                    }
                    authorRockingHorsePhase={
                      authorRockingHorseCharge?.fighterId === fid ? authorRockingHorseCharge.phase : null
                    }
                    daioshukeFloodPhase={
                      daioshukeFloodCharge?.fighterId === fid ? daioshukeFloodCharge.phase : null
                    }
                    haileyUltimatePhase={
                      haileyUltCharge?.fighterId === fid ? haileyUltCharge.phase : null
                    }
                    isHaileyBeamHit={Boolean(
                      haileyUltCharge?.phase === 'beam' && haileyUltCharge.targetIds.includes(fid)
                    )}
                    lushadelaPrayerPhase={
                      lushadelaPrayerCharge?.fighterId === fid ? lushadelaPrayerCharge.phase : null
                    }
                    celesaBeaconPhase={
                      celesaBeaconCharge?.fighterId === fid ? celesaBeaconCharge.phase : null
                    }
                    ineStarPhase={
                      ineStarCharge?.fighterId === fid ? ineStarCharge.phase : null
                    }
                    isIneStarHit={Boolean(
                      ineStarCharge?.phase === 'strike' && ineStarCharge.targetId === fid
                    )}
                    kagetsukiHellGateCharging={Boolean(
                      kagetsukiHellGateCharge?.phase === 'clouds' &&
                        kagetsukiHellGateCharge.fighterId === fid
                    )}
                    isKagetsukiHellGateTarget={Boolean(
                      kagetsukiHellGateCharge?.phase === 'bloodBurst' &&
                        kagetsukiHellGateCharge.targetId === fid
                    )}
                    manasBreezeCharging={manasBreezeCharge?.fighterId === fid}
                    endaratFallCharging={endaratFallCharge?.fighterId === fid}
                    calawayLuckyShotPhase={
                      calawayLuckyCharge?.fighterId === fid ? calawayLuckyCharge.phase : null
                    }
                    hasLivingTeammate={getTeamFighterIds('left', battle.format).some(
                      (allyId) => allyId !== fid && isFighterAlive(battle.fighters[allyId])
                    )}
                    ailanDaylilyPhase={
                      ailanDaylilyCharge?.fighterId === fid ? ailanDaylilyCharge.phase : null
                    }
                    isAilanDaylilyTarget={Boolean(
                      (ailanDaylilyCharge?.phase === 'whiteLink' && ailanDaylilyCharge.targetId === fid) ||
                        ailanWhiteLink?.targetId === fid
                    )}
                    isBattleWinner={battle.winner === 'left'}
                    isProtectedBySummons={p.charId === 'celesa' && hasLivingSummons(battle, fid)}
                    nitonaPendingEntombTriggers={
                      p.charId === 'nitona' ? battle.nitonaPendingEntombTriggers ?? 0 : 0
                    }
                    difficulty={battleDifficulty}
                  />
                </div>
              );
            })}
            {getTeamLivingSummons(battle, 'left').map((s) => {
              const canTarget =
                selectableTargetSide === 'left' && isCombatantSelectableAsEnemyTarget(battle, s);
              const hit = hitFighters[s.id] ?? ZERO_HIT_STATE;
              return (
                <div key={s.id} className="relative w-full max-w-[330px] phone-landscape:max-w-none">
                  <FighterStageCard
                    player={s}
                    opponent={getCombatant(battle, rightTargetId) ?? battle.fighters.right_0}
                    currentRound={battle.round}
                    slotLabel="召喚物"
                    isActiveTurn={battle.activeFighterId === s.id && !battle.winner}
                    actionsRemaining={battle.actionsRemaining}
                    actionsTotal={battle.actionsTotalThisTurn}
                    floatingEffects={floatingEffects.filter((f) => f.fighterId === s.id)}
                    combatVfx={fighterCombatVfx[s.id] ?? ZERO_COMBAT_VFX}
                    actionAnim={actionAnim?.fighterId === s.id ? actionAnim.type : 'idle'}
                    actionCardDefId={actionAnim?.fighterId === s.id ? actionAnim.cardDefId : undefined}
                    isHitAnimating={hit.active}
                    hitIsParry={hit.isParry}
                    animSeq={animSeq}
                    controlLabel={
                      isOnline && onlineCtx
                        ? onlineCtx.yourSide === 'left'
                          ? '我方'
                          : '對手'
                        : '玩家 1'
                    }
                    isTargetSelected={displayedTargetHighlight === s.id}
                    canSelectAsTarget={canTarget}
                    onSelectTarget={canTarget ? () => handleSelectTarget('right', s.id) : undefined}
                    climate={battle.climate}
                    isIneStarHit={Boolean(
                      ineStarCharge?.phase === 'strike' && ineStarCharge.targetId === s.id
                    )}
                    isKagetsukiHellGateTarget={Boolean(
                      kagetsukiHellGateCharge?.phase === 'bloodBurst' &&
                        kagetsukiHellGateCharge.targetId === s.id
                    )}
                    isBattleWinner={battle.winner === 'left'}
                    difficulty={battleDifficulty}
                  />
                </div>
              );
            })}
          </motion.div>

          {/* Center Battle Quotes & Battle Log */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
            animate={
              isIntroPending
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.985 }
                : { opacity: 1, scale: 1 }
            }
            transition={{
              duration: (prefersReducedMotion ? 0.2 : 0.42) / effectiveBattleSpeed,
              delay: isIntroPending || prefersReducedMotion ? 0 : 0.08 / effectiveBattleSpeed,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-stretch justify-center min-w-0 py-1 phone-landscape:py-0 gap-2.5 phone-landscape:gap-1.5"
          >
            {/* Battle Report Panel (戰報) */}
            <div className="w-full rounded-xl bg-[#0D1118]/88 backdrop-blur-md border border-white/12 p-3.5 phone-landscape:p-2 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] border-b border-white/10 pb-2 phone-landscape:pb-1 mb-2 phone-landscape:mb-1">
                <div className="flex items-center gap-1.5 font-display font-bold text-xs phone-landscape:text-[11px] text-[#F5C563]">
                  <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>戰場即時戰報</span>
                </div>
                {speedRatioMsg && (
                  <span className="font-mono-num text-[11px] phone-landscape:text-[10px] text-[#34D399]">{speedRatioMsg}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] phone-landscape:text-[10px] text-[#94A3B8] border-b border-white/[0.07] pb-2 phone-landscape:pb-1 mb-2 phone-landscape:mb-1">
                <span className="text-[#CBD5E1] font-medium">行動順位：</span>
                {battle.turnQueue
                  .map((id) => getCombatant(battle, id))
                  .filter((f): f is PlayerState => (f ? isFighterAlive(f) : false))
                  .map((f, i) => {
                    const isNow = f.id === battle.activeFighterId && !battle.winner;
                    return (
                      <span
                        key={f.id}
                        className={`font-mono-num ${
                          isNow
                            ? 'text-[#F5C563] font-bold'
                            : f.side === 'left'
                              ? 'text-[#93C5FD]'
                              : 'text-[#FCA5A5]'
                        }`}
                      >
                        {i > 0 ? '→ ' : ''}
                        {f.isSummon ? `[召]${f.name}` : f.name}({f.speed})
                      </span>
                    );
                  })}
              </div>

              <ul className="space-y-1.5 phone-landscape:space-y-1 max-h-36 phone-landscape:max-h-16 overflow-y-auto arena-scroll pr-1">
                {battle.logs.slice(0, 6).map((entry) => {
                  const baseColor =
                    entry.type === 'ko'
                      ? 'text-[#FEF08A] font-semibold'
                      : entry.type === 'system'
                        ? 'text-[#E2D3B3]'
                        : 'text-[#CBD5E1]';
                  const tokens = tokenizeCombatLogMessage(entry.message);
                  return (
                    <li key={entry.id} className={`text-xs phone-landscape:text-[10px] leading-snug ${baseColor}`}>
                      <span className="font-mono-num text-[#64748B] mr-1.5">R{entry.round}</span>
                      {tokens.map((tok, idx) =>
                        tok.kind === 'plain' ? (
                          <React.Fragment key={idx}>{tok.text}</React.Fragment>
                        ) : (
                          <span key={idx} className={getLogTokenClass(tok.kind)}>
                            {tok.text}
                          </span>
                        )
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </motion.div>

          {/* Right Team */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 36 }}
            animate={
              isIntroPending
                ? prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: 36 }
                : { opacity: 1, x: 0 }
            }
            transition={{
              duration: (prefersReducedMotion ? 0.2 : 0.48) / effectiveBattleSpeed,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-col items-center lg:items-end phone-landscape:items-stretch gap-2.5 phone-landscape:gap-1.5"
          >
            {getOrderedTeamFighterIds(battle, 'right').map((fid) => {
              const p = battle.fighters[fid];
              const canTarget =
                selectableTargetSide === 'right' && isCombatantSelectableAsEnemyTarget(battle, p);
              const canAllyTarget = rightIdiyasCanSelectAlly && isFighterTargetable(p);
              const hit = hitFighters[fid] ?? ZERO_HIT_STATE;
              return (
                <div key={fid} className="relative w-full max-w-[330px] phone-landscape:max-w-none">
                  <FighterStageCard
                    player={p}
                    opponent={getCombatant(battle, leftTargetId) ?? battle.fighters.left_0}
                    currentRound={battle.round}
                    slotLabel={battle.format === '1v1' ? '右方' : p.slot === 0 ? '前鋒' : '副將'}
                    isActiveTurn={battle.activeFighterId === fid && !battle.winner}
                    actionsRemaining={battle.actionsRemaining}
                    actionsTotal={battle.actionsTotalThisTurn}
                    floatingEffects={floatingEffects.filter((f) => f.fighterId === fid)}
                    combatVfx={fighterCombatVfx[fid] ?? ZERO_COMBAT_VFX}
                    actionAnim={actionAnim?.fighterId === fid ? actionAnim.type : 'idle'}
                    actionCardDefId={actionAnim?.fighterId === fid ? actionAnim.cardDefId : undefined}
                    isHitAnimating={hit.active}
                    hitIsParry={hit.isParry}
                    animSeq={animSeq}
                    controlLabel={
                      isOnline && onlineCtx
                        ? onlineCtx.yourSide === 'right'
                          ? '我方'
                          : '對手'
                        : rightMode === 'AI'
                          ? '電腦'
                          : '玩家 2'
                    }
                    isTargetSelected={displayedTargetHighlight === fid}
                    canSelectAsTarget={canTarget}
                    onSelectTarget={canTarget ? () => handleSelectTarget('left', fid) : undefined}
                    isAllyTargetSelected={rightIdiyasCanSelectAlly && rightAllyTargetId === fid}
                    canSelectAsAllyTarget={canAllyTarget}
                    onSelectAllyTarget={
                      canAllyTarget ? () => handleSelectAllyTarget('right', fid) : undefined
                    }
                    climate={battle.climate}
                    isLiUltimateCharging={liUltimateCharge?.fighterId === fid}
                    akatsukiEdgePhase={
                      akatsukiEdgeCharge?.fighterId === fid ? akatsukiEdgeCharge.phase : null
                    }
                    akatsukiCinematicVariant={
                      akatsukiEdgeCharge?.fighterId === fid ? akatsukiEdgeCharge.variant : null
                    }
                    yuyuchenInfinitePhase={
                      yuyuchenInfiniteCharge?.fighterId === fid ? yuyuchenInfiniteCharge.phase : null
                    }
                    vaChaosTransformPhase={
                      vaChaosTransformCharge?.fighterId === fid ? vaChaosTransformCharge.phase : null
                    }
                    vaOrderReturnPhase={
                      vaOrderReturnCharge?.fighterId === fid ? vaOrderReturnCharge.phase : null
                    }
                    sotetsuMountainCharging={sotetsuMountainCharge?.fighterId === fid}
                    luoluoweiDelusionPhase={
                      luoluoweiDelusionCharge?.fighterId === fid ? luoluoweiDelusionCharge.phase : null
                    }
                    authorRockingHorsePhase={
                      authorRockingHorseCharge?.fighterId === fid ? authorRockingHorseCharge.phase : null
                    }
                    daioshukeFloodPhase={
                      daioshukeFloodCharge?.fighterId === fid ? daioshukeFloodCharge.phase : null
                    }
                    haileyUltimatePhase={
                      haileyUltCharge?.fighterId === fid ? haileyUltCharge.phase : null
                    }
                    isHaileyBeamHit={Boolean(
                      haileyUltCharge?.phase === 'beam' && haileyUltCharge.targetIds.includes(fid)
                    )}
                    lushadelaPrayerPhase={
                      lushadelaPrayerCharge?.fighterId === fid ? lushadelaPrayerCharge.phase : null
                    }
                    celesaBeaconPhase={
                      celesaBeaconCharge?.fighterId === fid ? celesaBeaconCharge.phase : null
                    }
                    ineStarPhase={
                      ineStarCharge?.fighterId === fid ? ineStarCharge.phase : null
                    }
                    isIneStarHit={Boolean(
                      ineStarCharge?.phase === 'strike' && ineStarCharge.targetId === fid
                    )}
                    kagetsukiHellGateCharging={Boolean(
                      kagetsukiHellGateCharge?.phase === 'clouds' &&
                        kagetsukiHellGateCharge.fighterId === fid
                    )}
                    isKagetsukiHellGateTarget={Boolean(
                      kagetsukiHellGateCharge?.phase === 'bloodBurst' &&
                        kagetsukiHellGateCharge.targetId === fid
                    )}
                    manasBreezeCharging={manasBreezeCharge?.fighterId === fid}
                    endaratFallCharging={endaratFallCharge?.fighterId === fid}
                    calawayLuckyShotPhase={
                      calawayLuckyCharge?.fighterId === fid ? calawayLuckyCharge.phase : null
                    }
                    hasLivingTeammate={getTeamFighterIds('right', battle.format).some(
                      (allyId) => allyId !== fid && isFighterAlive(battle.fighters[allyId])
                    )}
                    ailanDaylilyPhase={
                      ailanDaylilyCharge?.fighterId === fid ? ailanDaylilyCharge.phase : null
                    }
                    isAilanDaylilyTarget={Boolean(
                      (ailanDaylilyCharge?.phase === 'whiteLink' && ailanDaylilyCharge.targetId === fid) ||
                        ailanWhiteLink?.targetId === fid
                    )}
                    isBattleWinner={battle.winner === 'right'}
                    isProtectedBySummons={p.charId === 'celesa' && hasLivingSummons(battle, fid)}
                    nitonaPendingEntombTriggers={
                      p.charId === 'nitona' ? battle.nitonaPendingEntombTriggers ?? 0 : 0
                    }
                    difficulty={battleDifficulty}
                  />
                </div>
              );
            })}
            {getTeamLivingSummons(battle, 'right').map((s) => {
              const canTarget =
                selectableTargetSide === 'right' && isCombatantSelectableAsEnemyTarget(battle, s);
              const hit = hitFighters[s.id] ?? ZERO_HIT_STATE;
              return (
                <div key={s.id} className="relative w-full max-w-[330px] phone-landscape:max-w-none">
                  <FighterStageCard
                    player={s}
                    opponent={getCombatant(battle, leftTargetId) ?? battle.fighters.left_0}
                    currentRound={battle.round}
                    slotLabel="召喚物"
                    isActiveTurn={battle.activeFighterId === s.id && !battle.winner}
                    actionsRemaining={battle.actionsRemaining}
                    actionsTotal={battle.actionsTotalThisTurn}
                    floatingEffects={floatingEffects.filter((f) => f.fighterId === s.id)}
                    combatVfx={fighterCombatVfx[s.id] ?? ZERO_COMBAT_VFX}
                    actionAnim={actionAnim?.fighterId === s.id ? actionAnim.type : 'idle'}
                    actionCardDefId={actionAnim?.fighterId === s.id ? actionAnim.cardDefId : undefined}
                    isHitAnimating={hit.active}
                    hitIsParry={hit.isParry}
                    animSeq={animSeq}
                    controlLabel={
                      isOnline && onlineCtx
                        ? onlineCtx.yourSide === 'right'
                          ? '我方'
                          : '對手'
                        : rightMode === 'AI'
                          ? '電腦'
                          : '玩家 2'
                    }
                    isTargetSelected={displayedTargetHighlight === s.id}
                    canSelectAsTarget={canTarget}
                    onSelectTarget={canTarget ? () => handleSelectTarget('left', s.id) : undefined}
                    climate={battle.climate}
                    isIneStarHit={Boolean(
                      ineStarCharge?.phase === 'strike' && ineStarCharge.targetId === s.id
                    )}
                    isKagetsukiHellGateTarget={Boolean(
                      kagetsukiHellGateCharge?.phase === 'bloodBurst' &&
                        kagetsukiHellGateCharge.targetId === s.id
                    )}
                    isBattleWinner={battle.winner === 'right'}
                    difficulty={battleDifficulty}
                  />
                </div>
              );
            })}
          </motion.div>
        </div>

        {/* 反世界 (Anti-World): Inverted Monochrome Mirror below Main Battlefield */}
        {battle.negativeFighters && (
          <section
            aria-label="反世界"
            className="relative overflow-hidden rounded-xl border border-white/25 bg-[#07090D]/94 p-3 sm:p-4 phone-landscape:p-2 grayscale shadow-[inset_0_0_32px_rgba(255,255,255,0.08)] space-y-3 phone-landscape:space-y-1.5"
          >
            {/* Continuous Chaos Flow VFX until 反世界 disappears or battle ends */}
            {!battle.winner && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden z-0"
              >
                {/* Surging chaotic tide streams */}
                <div
                  className="antiworld-chaos-stream-a absolute -inset-x-1/4 -inset-y-1/3 rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(ellipse 68% 44% at 32% 52%, rgba(255,255,255,0.16), rgba(161,161,170,0.08) 45%, transparent 72%), linear-gradient(108deg, transparent 15%, rgba(228,228,231,0.14) 48%, rgba(82,82,91,0.22) 62%, transparent 86%)',
                  }}
                />
                <div
                  className="antiworld-chaos-stream-b absolute -inset-x-1/4 -inset-y-1/3 rounded-full blur-2xl"
                  style={{
                    background:
                      'radial-gradient(ellipse 62% 48% at 70% 48%, rgba(244,244,245,0.15), rgba(113,113,122,0.1) 48%, transparent 74%), linear-gradient(-112deg, transparent 18%, rgba(212,212,216,0.13) 50%, rgba(63,63,70,0.24) 65%, transparent 88%)',
                  }}
                />

                {/* Dual counter-rotating chaos energy vortexes anchored at center */}
                <div
                  className="antiworld-chaos-vortex-cw absolute left-1/2 top-1/2 w-[420px] h-[420px] rounded-full opacity-35"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.26) 42deg, transparent 98deg, rgba(161,161,170,0.22) 170deg, transparent 235deg, rgba(244,244,245,0.24) 300deg, transparent 360deg)',
                    maskImage: 'radial-gradient(circle, transparent 22%, black 52%, transparent 72%)',
                    WebkitMaskImage:
                      'radial-gradient(circle, transparent 22%, black 52%, transparent 72%)',
                  }}
                />
                <div
                  className="antiworld-chaos-vortex-ccw absolute left-1/2 top-1/2 w-[310px] h-[310px] rounded-full opacity-40"
                  style={{
                    background:
                      'conic-gradient(from 90deg, transparent 0deg, rgba(228,228,231,0.28) 54deg, transparent 130deg, rgba(255,255,255,0.24) 220deg, transparent 305deg)',
                    maskImage: 'radial-gradient(circle, transparent 18%, black 48%, transparent 74%)',
                    WebkitMaskImage:
                      'radial-gradient(circle, transparent 18%, black 48%, transparent 74%)',
                  }}
                />

                {/* Drifting chaotic void motes */}
                {[
                  { left: '8%', top: '76%', dur: '5.2s', delay: '0s', size: 4 },
                  { left: '16%', top: '34%', dur: '6.4s', delay: '-1.4s', size: 3 },
                  { left: '24%', top: '62%', dur: '4.9s', delay: '-2.6s', size: 5 },
                  { left: '34%', top: '24%', dur: '6.1s', delay: '-0.8s', size: 3 },
                  { left: '42%', top: '80%', dur: '5.5s', delay: '-3.1s', size: 4 },
                  { left: '51%', top: '28%', dur: '4.7s', delay: '-1.9s', size: 5 },
                  { left: '58%', top: '72%', dur: '6.6s', delay: '-4.2s', size: 3 },
                  { left: '66%', top: '36%', dur: '5.1s', delay: '-2.1s', size: 4 },
                  { left: '74%', top: '78%', dur: '5.9s', delay: '-0.5s', size: 5 },
                  { left: '82%', top: '26%', dur: '4.8s', delay: '-3.5s', size: 3 },
                  { left: '90%', top: '64%', dur: '6.2s', delay: '-1.1s', size: 4 },
                  { left: '48%', top: '52%', dur: '5.3s', delay: '-2.8s', size: 4 },
                ].map((mote, idx) => (
                  <span
                    key={`antiworld-mote-${idx}`}
                    className="antiworld-chaos-mote absolute rounded-full bg-white/80 shadow-[0_0_8px_rgba(255,255,255,0.65)]"
                    style={{
                      left: mote.left,
                      top: mote.top,
                      width: `${mote.size}px`,
                      height: `${mote.size}px`,
                      animationDuration: mote.dur,
                      animationDelay: mote.delay,
                    }}
                  />
                ))}

                {/* Pulsing rim glow */}
                <div
                  className="antiworld-chaos-edge-pulse absolute inset-0 rounded-xl"
                  style={{
                    boxShadow: 'inset 0 0 36px rgba(255,255,255,0.16)',
                  }}
                />
              </div>
            )}

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/15">
              <div className="flex items-center gap-2">
                <span className="text-xs sm:text-sm font-display font-bold tracking-wide text-[#F4F4F5]">
                  反世界 · 黑白顛倒鏡像
                </span>
                <span className="text-[11px] text-[#A1A1AA]">
                  （僅 Anastasia 可選目標出牌 · 無被動／無天氣／先鋒不分擔傷害）
                </span>
              </div>
              {yourTurnAnastasiaNeg && (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded border border-white/40 bg-white/10 text-white">
                  Anastasia 渾沌鎖定中
                </span>
              )}
            </div>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[272px_minmax(260px,1fr)_272px] phone-landscape:grid-cols-[minmax(180px,1fr)_minmax(145px,0.75fr)_minmax(180px,1fr)] items-center phone-landscape:items-start gap-3 lg:gap-4 phone-landscape:gap-2">
              {/* Negative Left Team (inverted vertical stack) */}
              <div className="flex flex-col-reverse items-center lg:items-start phone-landscape:items-stretch gap-2.5 phone-landscape:gap-1.5">
                {getOrderedTeamFighterIds(battle, 'left').map((fid) => {
                  const negP = battle.negativeFighters?.[fid];
                  if (!negP) return null;
                  const canTarget =
                    negativeSelectableTargetSide === 'left' &&
                    isNegativeCombatantSelectable(negP);
                  return (
                    <FighterStageCard
                      key={`neg-${fid}`}
                      player={negP}
                      opponent={
                        getNegativeFighter(battle, rightNegativeTargetId) ??
                        battle.negativeFighters?.right_0 ??
                        battle.fighters.right_0
                      }
                      currentRound={battle.round}
                      slotLabel={battle.format === '1v1' ? '鏡像' : negP.slot === 0 ? '前鋒(無分擔)' : '副將'}
                      isActiveTurn={false}
                      actionsRemaining={0}
                      actionsTotal={1}
                      floatingEffects={[]}
                      combatVfx={ZERO_COMBAT_VFX}
                      actionAnim="idle"
                      isHitAnimating={false}
                      hitIsParry={false}
                      animSeq={animSeq}
                      controlLabel={
                        isOnline && onlineCtx
                          ? onlineCtx.yourSide === 'left'
                            ? '負·我方'
                            : '負·對手'
                          : '負·左方'
                      }
                      isTargetSelected={displayedNegativeTargetHighlight === fid}
                      canSelectAsTarget={canTarget}
                      onSelectTarget={
                        canTarget ? () => handleSelectTarget('right', fid, 'negative') : undefined
                      }
                      isBattleWinner={false}
                      difficulty={battleDifficulty}
                    />
                  );
                })}
                {Object.values(battle.negativeSummons ?? {})
                  .filter((s) => s.side === 'left' && s.hp > 0)
                  .map((s) => {
                    const canTarget =
                      negativeSelectableTargetSide === 'left' && s.hp > 0;
                    return (
                      <FighterStageCard
                        key={`neg-${s.id}`}
                        player={s}
                        opponent={
                          getNegativeFighter(battle, rightNegativeTargetId) ??
                          battle.negativeFighters?.right_0 ??
                          battle.fighters.right_0
                        }
                        currentRound={battle.round}
                        slotLabel="鏡像召喚"
                        isActiveTurn={false}
                        actionsRemaining={0}
                        actionsTotal={1}
                        floatingEffects={[]}
                        combatVfx={ZERO_COMBAT_VFX}
                        actionAnim="idle"
                        isHitAnimating={false}
                        hitIsParry={false}
                        animSeq={animSeq}
                        controlLabel="負·召喚"
                        isTargetSelected={displayedNegativeTargetHighlight === s.id}
                        canSelectAsTarget={canTarget}
                        onSelectTarget={
                          canTarget
                            ? () => handleSelectTarget('right', s.id, 'negative')
                            : undefined
                        }
                        isBattleWinner={false}
                        difficulty={battleDifficulty}
                      />
                    );
                  })}
              </div>

              {/* Negative Center Sync Info */}
              <div className="rounded-lg border border-white/15 bg-[#0C0E13]/85 p-3 text-center space-y-1.5">
                <div className="text-xs font-display font-bold text-[#E4E4E7] tracking-wider">
                  雙界鏡像血量同步法則
                </div>
                <div className="text-[11px] font-mono-num font-bold text-amber-200/90">
                  {isNegativeBattlefieldInteractionRound(battle.round)
                    ? `本回合（第 ${battle.round} 回合）已完成交互 · 下次交互：第 ${battle.round + 1} 回合開始時`
                    : `下次雙界交互：第 ${battle.round + 1} 回合開始時`}
                </div>
                <p className="text-[11px] leading-relaxed text-[#A1A1AA]">
                  每回合交互一次（第 2、3、4… 回合開始時同步血量）：若對手主戰場生命高於反世界且當前為 Vivian 出牌，反世界該對手恢復該差距的 50%；若對手反世界血量較低且為 Anastasia 出牌，主戰場降為相同；若我方反世界血量較高，主戰場恢復該差距的 50%；其餘以主戰場覆寫反世界。Anastasia 陣亡後反世界完全消失。
                </p>
              </div>

              {/* Negative Right Team (inverted vertical stack) */}
              <div className="flex flex-col-reverse items-center lg:items-end phone-landscape:items-stretch gap-2.5 phone-landscape:gap-1.5">
                {getOrderedTeamFighterIds(battle, 'right').map((fid) => {
                  const negP = battle.negativeFighters?.[fid];
                  if (!negP) return null;
                  const canTarget =
                    negativeSelectableTargetSide === 'right' &&
                    isNegativeCombatantSelectable(negP);
                  return (
                    <FighterStageCard
                      key={`neg-${fid}`}
                      player={negP}
                      opponent={
                        getNegativeFighter(battle, leftNegativeTargetId) ??
                        battle.negativeFighters?.left_0 ??
                        battle.fighters.left_0
                      }
                      currentRound={battle.round}
                      slotLabel={battle.format === '1v1' ? '鏡像' : negP.slot === 0 ? '前鋒(無分擔)' : '副將'}
                      isActiveTurn={false}
                      actionsRemaining={0}
                      actionsTotal={1}
                      floatingEffects={[]}
                      combatVfx={ZERO_COMBAT_VFX}
                      actionAnim="idle"
                      isHitAnimating={false}
                      hitIsParry={false}
                      animSeq={animSeq}
                      controlLabel={
                        isOnline && onlineCtx
                          ? onlineCtx.yourSide === 'right'
                            ? '負·我方'
                            : '負·對手'
                          : '負·右方'
                      }
                      isTargetSelected={displayedNegativeTargetHighlight === fid}
                      canSelectAsTarget={canTarget}
                      onSelectTarget={
                        canTarget ? () => handleSelectTarget('left', fid, 'negative') : undefined
                      }
                      isBattleWinner={false}
                      difficulty={battleDifficulty}
                    />
                  );
                })}
                {Object.values(battle.negativeSummons ?? {})
                  .filter((s) => s.side === 'right' && s.hp > 0)
                  .map((s) => {
                    const canTarget =
                      negativeSelectableTargetSide === 'right' && s.hp > 0;
                    return (
                      <FighterStageCard
                        key={`neg-${s.id}`}
                        player={s}
                        opponent={
                          getNegativeFighter(battle, leftNegativeTargetId) ??
                          battle.negativeFighters?.left_0 ??
                          battle.fighters.left_0
                        }
                        currentRound={battle.round}
                        slotLabel="鏡像召喚"
                        isActiveTurn={false}
                        actionsRemaining={0}
                        actionsTotal={1}
                        floatingEffects={[]}
                        combatVfx={ZERO_COMBAT_VFX}
                        actionAnim="idle"
                        isHitAnimating={false}
                        hitIsParry={false}
                        animSeq={animSeq}
                        controlLabel="負·召喚"
                        isTargetSelected={displayedNegativeTargetHighlight === s.id}
                        canSelectAsTarget={canTarget}
                        onSelectTarget={
                          canTarget
                            ? () => handleSelectTarget('left', s.id, 'negative')
                            : undefined
                        }
                        isBattleWinner={false}
                        difficulty={battleDifficulty}
                      />
                    );
                  })}
              </div>
            </div>
          </section>
        )}

        {/* Bottom Player Hand (Opponent hand cards are never shown) */}
        <div className="pt-2 phone-landscape:pt-1 border-t border-white/10">
          {renderHandPanel(displayedHandTeamSide)}
        </div>
      </main>

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 phone-landscape:p-2"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[88dvh] phone-landscape:max-h-[94dvh] flex flex-col rounded-xl bg-[#141923] border border-white/15 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 phone-landscape:px-4 py-4 phone-landscape:py-2.5 border-b border-white/10 shrink-0">
              <h3 className="font-display text-lg phone-landscape:text-base font-bold text-[#F4F1EA]">
                {battle.format} 對戰機制速覽
              </h3>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="關閉規則"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 phone-landscape:p-3.5 space-y-2.5 text-xs leading-relaxed text-[#CBD5E1] overflow-y-auto arena-scroll">
              <p>
                •{' '}
                {battle.format === '1v1'
                  ? '雙方各派出 1 名角色進行單挑對決。'
                  : '雙方各派出 2 名角色作戰（前鋒 / 副將），可自由點選敵方「前鋒」或「副將」作為目標；當我方「前鋒」存活時，敵方對「副將」造成的傷害將由「前鋒」分擔 65%，副將僅承受剩餘 35%。'}
              </p>
              {battle.format === '2v2' && (
                <p>
                  • 羅恩賽斯特「襲」可使接下來 2 次對副將的攻擊傷害 +20%；隊伍兩名角色皆存活時，任一角色行動皆可消耗 1 次出牌機會，將己方「前鋒」與「副將」位置互換；海莉的「祈禱／禱告」與瑪娜絲的全技能皆可指定自己或隊友施放。
                </p>
              )}
              <p>• 所有傷害、反彈與比例計算均四捨五入至整數；所有角色的「護甲」每 1 點提供 0.7% 傷害減免（護甲消散回血與百戰盔甲僅限蒼鐵）。「潮濕」可無限疊加，失手機率上限為 60%。</p>
              <p>• 計時秒與棄牌：開戰前可選擇是否開啟「計時秒」（預設開啟，每位角色每個出牌輪次限時 15 秒，若時間結束仍未出牌將隨機丟棄 1 張手牌）。出牌階段可開啟「棄牌」模式消耗 1 次出牌機會丟棄 1 張手牌，任意角色棄牌後速度提升 2 點（持續至下次出牌，不可疊加）；璃棄掉「水袖藏刀」、「踏浪遠行」或「清泉凝望」時會將一張「瀑流斬」加入手牌。</p>
              <p>• 每回合依場上存活角色的速度由高至低依序行動（速度相同時，由手牌較多者先行動）；速度達所選目標的 1.5× / 2× / 3× 時，該回合可連出 2 / 3 / 4 張牌。</p>
              <p>• 場景氣候：開局隨機白晝或黑夜並每 2 回合交替；第 3 回合起每回合 25% 機率降雨（其中 33% 轉暴風雨），全員附著「潮濕」；第 7 回合起白晝/黑夜各有 20% 機率轉為延長 1 回合的「烈陽」或「永夜」；黑夜各有 33% 機率附帶「滿月」或「無月暗夜」；第 15 回合起進入「晝夜紊亂」；第 31 回合起氣候將永久轉變為「流星雨」，每回合對所有角色造成 10% 最大生命（每回合再遞增 20%）的真實傷害（無視護甲與免傷）。滑鼠懸停頂部氣候列可檢視各角色即時影響。</p>
              <p>• 敵方{battle.format === '1v1' ? '角色' : '小隊兩名角色皆'}戰敗時即獲得勝利。</p>
            </div>
          </div>
        </div>
      )}

      {/* In-Battle Character & Deck Compendium Modal */}
      {showCompendiumModal && (() => {
        const inspectedChar = getEffectiveCharacterDefinition(compendiumCharId, battleDifficulty);
        const deckTotal = inspectedChar.deckSpec.reduce((s, c) => s + c.count, 0);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-4 phone-landscape:p-2 backdrop-blur-sm"
            onClick={() => setShowCompendiumModal(false)}
          >
            <div
              className="w-full max-w-4xl max-h-[88vh] phone-landscape:max-h-[94dvh] phone-landscape:h-[94dvh] flex flex-col rounded-xl bg-[#141923] border border-white/15 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-5 phone-landscape:px-3.5 py-3.5 phone-landscape:py-2 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-3 min-w-0 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    {compendiumTab === 'climates' ? (
                      <CloudSun className="w-4 h-4 text-[#F5C563] shrink-0" aria-hidden="true" />
                    ) : (
                      <Library className="w-4 h-4 text-[#F5C563] shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="font-display text-lg phone-landscape:text-base font-bold text-[#F4F1EA] truncate">
                      {compendiumTab === 'climates'
                        ? '場景氣候圖鑑'
                        : `角色與牌組圖鑑（${battleDifficulty === 'simple' ? '簡單模式' : '一般模式'}）`}
                    </h3>
                  </div>

                  <div className="inline-flex rounded-lg bg-[#0D1118] border border-white/10 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setCompendiumTab('characters')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        compendiumTab === 'characters'
                          ? 'bg-[#1E2636] text-[#F5C563]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      劍士牌組
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompendiumTab('climates')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        compendiumTab === 'climates'
                          ? 'bg-[#1E2636] text-[#F5C563]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      氣候圖鑑
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCompendiumModal(false)}
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                  aria-label="關閉圖鑑"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {compendiumTab === 'climates' ? (
                <div className="flex-1 min-h-0 overflow-y-auto arena-scroll p-4 sm:p-5 phone-landscape:p-3">
                  <ClimateCompendiumContent />
                </div>
              ) : (
              <div className="flex-1 min-h-0 flex flex-col md:flex-row phone-landscape:flex-row overflow-hidden">
                {/* Character selector list */}
                <aside className="md:w-56 phone-landscape:w-44 shrink-0 border-b md:border-b-0 md:border-r phone-landscape:border-b-0 phone-landscape:border-r border-white/10 bg-[#0D1118]/70 p-2.5 phone-landscape:p-1.5 flex md:flex-col phone-landscape:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto phone-landscape:overflow-y-auto arena-scroll">
                  {CHARACTER_LIST.map((char) => {
                    const selected = char.id === compendiumCharId;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => setCompendiumCharId(char.id)}
                        className={`flex items-center gap-2.5 rounded-lg p-2 border text-left transition-colors cursor-pointer shrink-0 md:shrink ${
                          selected
                            ? 'bg-[#1E2636] border-[#D4A853] text-[#F4F1EA]'
                            : 'bg-[#121722]/80 border-white/10 text-[#CBD5E1] hover:border-white/25'
                        }`}
                      >
                        <img
                          src={char.portraitUrl}
                          alt={char.name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-10 rounded object-cover object-top border border-white/15 bg-[#0B0E14] shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm leading-tight truncate">
                            {char.name}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] truncate">
                            {char.roleTag ?? char.title}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </aside>

                {/* Character detail & deck list */}
                <div className="flex-1 min-h-0 overflow-y-auto arena-scroll p-4 sm:p-5 phone-landscape:p-3 space-y-5 phone-landscape:space-y-3">
                  <div className="flex flex-col sm:flex-row phone-landscape:flex-row gap-4 phone-landscape:gap-3 pb-4 phone-landscape:pb-2.5 border-b border-white/10">
                    <div className="w-24 h-32 phone-landscape:w-16 phone-landscape:h-20 rounded-lg overflow-hidden border border-white/15 bg-[#0B0E14] shrink-0 mx-auto sm:mx-0 phone-landscape:mx-0">
                      <img
                        src={inspectedChar.portraitUrl}
                        alt={inspectedChar.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <h4 className="font-display text-2xl font-bold text-[#F4F1EA]">
                            {inspectedChar.name}
                          </h4>
                          <span className="text-xs text-[#94A3B8]">{inspectedChar.title}</span>
                        </div>
                        <span className="text-xs font-semibold text-[#D4A853]">
                          {inspectedChar.roleTag ?? inspectedChar.epithet}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#CBD5E1] font-mono-num tabular-nums">
                        <span>
                          {inspectedChar.id === 'nitona' ? '日光能量' : '生命'}{' '}
                          <strong className="text-[#F4F1EA]">
                            {inspectedChar.id === 'vivian_anastasia'
                              ? '450 + 450'
                              : `${inspectedChar.maxHp}${inspectedChar.id === 'nitona' ? '%' : ''}`}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Swords className="w-3 h-3 text-[#C83E37]" aria-hidden="true" />
                          <strong className="text-[#F4F1EA]">
                            {inspectedChar.id === 'vivian_anastasia'
                              ? '45 / 55'
                              : inspectedChar.baseAtk}
                          </strong>
                        </span>
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Zap className="w-3 h-3 text-[#F5C563]" aria-hidden="true" />
                          <strong className="text-[#F4F1EA]">{inspectedChar.baseSpeed}</strong>
                        </span>
                        {inspectedChar.baseArmor > 0 && (
                          <>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Shield className="w-3 h-3 text-[#60A5FA]" aria-hidden="true" />
                              <strong className="text-[#F4F1EA]">{inspectedChar.baseArmor}</strong>
                            </span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-[#475569]">·</span>
                        <span className="text-[#94A3B8]">
                          牌庫 {deckTotal} 張{inspectedChar.id === 'lushadela' ? ' · 手牌上限 5 張' : ''}
                        </span>
                      </div>

                      <div className="rounded-lg bg-[#0D1118] border border-white/10 p-3 text-xs leading-relaxed text-[#E2E8F0]">
                        <span className="font-bold text-[#F5C563]">
                          被動「{inspectedChar.passiveName}」：
                        </span>
                        {inspectedChar.passiveDescription}
                      </div>
                    </div>
                  </div>

                  <div>
                    {(inspectedChar.id === 'akatsuki' ||
                      inspectedChar.id === 'endarat' ||
                      inspectedChar.id === 'vivian_anastasia') && (
                      <h5 className="font-display font-bold text-sm text-[#F5C563] mb-2.5">
                        {inspectedChar.id === 'akatsuki'
                          ? '初始牌組 · 「心合」流派'
                          : inspectedChar.id === 'endarat'
                            ? '初始牌組 · 「騎士」形態'
                            : '初始牌組 · Vivian「秩序」（450 命 / 45 攻 / 33 速）'}
                      </h5>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {inspectedChar.deckSpec.map((card) => {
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
                              <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-[#F4F1EA]">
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
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {!isCharacterSelectableInDifficulty(inspectedChar.id, battleDifficulty) && (
                    <div className="rounded-lg border border-[#EF4444]/40 bg-[#7F1D1D]/30 px-3.5 py-2 text-xs font-semibold text-[#FECACA]">
                      ※ 此角色於本場「簡單模式」中無法出戰。
                    </div>
                  )}

                  {inspectedChar.id === 'akatsuki' && (
                    <div className="pt-3 border-t border-white/10">
                      <h5 className="font-display font-bold text-sm text-[#FCA5A5] mb-2.5">
                        解放牌組 · 「鋒刃」流派（使用「鋒刃解放」後切換）
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {getEffectiveAkatsukiEdgeDeck(battleDifficulty).map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0D1118] border border-[#C83E37]/30 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-sm text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {inspectedChar.id === 'endarat' && (
                    <div className="pt-3 border-t border-white/10">
                      <h5 className="font-display font-bold text-sm text-[#FB7185] mb-2.5">
                        覺醒牌組 · 「地獄」形態（700 命 / 120 攻 / 16 速）
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {getEffectiveEndaratHellDeck(battleDifficulty).map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0D1118] border border-[#E11D48]/30 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-sm text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {inspectedChar.id === 'vivian_anastasia' && (
                    <div className="pt-3 border-t border-white/10">
                      <h5 className="font-display font-bold text-sm text-[#D4D4D8] mb-2.5">
                        切換牌組 · Anastasia「渾沌」（450 命 / 55 攻 / 33 速 · 反世界作戰）
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {getEffectiveAnastasiaChaosDeck(battleDifficulty).map((card) => (
                          <div
                            key={card.id}
                            className="rounded-lg bg-[#0D1118] border border-[#71717A]/40 p-3.5 flex flex-col gap-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display font-bold text-sm text-[#F4F1EA]">
                                {card.name}
                              </span>
                              <span className="font-mono-num text-xs font-bold text-[#F5C563] whitespace-nowrap">
                                × {card.count} 張
                              </span>
                            </div>
                            <p className="text-xs leading-relaxed text-[#CBD5E1]">
                              {card.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {inspectedChar.id === 'celesa' && (
                    <div className="pt-3 border-t border-white/10 space-y-4">
                      <h5 className="font-display font-bold text-sm text-[#F59E0B]">
                        軍團召喚物與專屬牌組（場上最多 3 隻 · 手牌上限 4 張 · 護主且溢出傷害接續承擔）
                      </h5>
                      {(['turret', 'tank', 'ultimate_weapon'] as const).map((kind) => {
                        const meta = CELESA_SUMMON_META[kind];
                        const sDeckTotal = meta.deck.reduce((s, c) => s + c.count, 0);
                        return (
                          <div
                            key={kind}
                            className="rounded-lg bg-[#0D1118]/90 border border-[#F59E0B]/30 p-3.5 space-y-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                              <img
                                src={meta.portraitUrl}
                                alt={meta.name}
                                referrerPolicy="no-referrer"
                                className="w-12 h-14 rounded object-cover object-top border border-[#F59E0B]/40 bg-[#0B0E14] shrink-0"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-display font-bold text-base text-[#FEF3C7]">
                                    {meta.name}
                                  </span>
                                  <span className="font-mono-num text-[11px] text-[#F59E0B]">
                                    {meta.durationLabel} · 牌庫 {sDeckTotal} 張
                                  </span>
                                </div>
                                <div className="text-xs text-[#CBD5E1] font-mono-num">
                                  繼承：{meta.hpRatioLabel} · {meta.atkRatioLabel} · {meta.speedRatioLabel}
                                </div>
                              </div>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {meta.deck.map((card) => (
                                <div
                                  key={card.id}
                                  className="rounded-md bg-[#121722] border border-white/10 p-3 flex flex-col gap-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-display font-bold text-xs text-[#F4F1EA]">
                                      {card.name}
                                    </span>
                                    <span className="font-mono-num text-[11px] font-bold text-[#F5C563] whitespace-nowrap">
                                      × {card.count} 張
                                    </span>
                                  </div>
                                  <p className="text-[11px] leading-relaxed text-[#CBD5E1]">
                                    {card.description}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {inspectedChar.id === 'daioshuke' && (
                    <div className="pt-3 border-t border-white/10 space-y-2.5">
                      <h5 className="font-display font-bold text-sm text-[#38BDF8]">
                        機械授軀 · 電容空位符號效果表（由左往右填滿 3 格觸發）
                      </h5>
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
              )}
            </div>
          </div>
        );
      })()}

      {/* Attribute-Themed Victory Character Close-Up Card Overlay */}
      <AnimatePresence>
        {showVictorySpotlight &&
          (battle.winner === 'left' || battle.winner === 'right') &&
          !isLiCinematicBusy &&
          (() => {
            const teamIds = getOrderedTeamFighterIds(battle, battle.winner);
            const rankedIds = [...teamIds].sort((a, b) => {
              const fa = battle.fighters[a];
              const fb = battle.fighters[b];
              const aliveDiff = Number(isFighterAlive(fb)) - Number(isFighterAlive(fa));
              if (aliveDiff !== 0) return aliveDiff;
              const dmgDiff = fb.stats.totalDamageDealt - fa.stats.totalDamageDealt;
              if (dmgDiff !== 0) return dmgDiff;
              return fb.stats.cardsPlayed - fa.stats.cardsPlayed;
            });
            const leadId = rankedIds[0];
            if (!leadId) return null;
            const winnerFighter = battle.fighters[leadId];
            const teammateId = rankedIds.find((id) => id !== leadId);
            const teammateFighter = teammateId ? battle.fighters[teammateId] : null;
            return (
              <VictorySpotlightOverlay
                key={`victory-spotlight-${battle.winner}-${leadId}`}
                winnerSide={battle.winner}
                winnerFighter={winnerFighter}
                teammateFighter={teammateFighter}
                format={battle.format}
                round={battle.round}
                isOnline={isOnline}
                yourSide={onlineCtx?.yourSide}
                isAdventure={Boolean(adventureCtx)}
                speedMultiplier={effectiveBattleSpeed}
                onContinueToSummary={() => {
                  setShowVictorySpotlight(false);
                  setVictorySpotlightDone(true);
                  setShowVictoryModal(true);
                }}
                onQuickRematch={!isOnline && !adventureCtx ? onRematch : undefined}
                onFinishAdventureStage={
                  adventureCtx
                    ? () => adventureCtx.onFinishStageBattle(battle.winner!, battle.round)
                    : undefined
                }
                adventureFinishLabel={
                  adventureCtx
                    ? battle.winner === 'left'
                      ? adventureCtx.stageIndex + 1 < adventureCtx.totalStages
                        ? '推進冒險關卡'
                        : '登錄冒險戰績'
                      : (adventureCtx.retriesRemaining ?? 2) > 0
                        ? `重整挑戰此關（剩 ${adventureCtx.retriesRemaining ?? 2} 次重來）`
                        : '查看冒險結算'
                    : undefined
                }
              />
            );
          })()}
      </AnimatePresence>

      {/* Victory / Game Over Modal with Battle Report */}
      {showVictoryModal && battle.winner && !isLiCinematicBusy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 phone-landscape:p-2 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-3xl max-h-[90vh] phone-landscape:max-h-[94dvh] flex flex-col rounded-xl bg-[#141923] border border-[#D4A853]/60 shadow-2xl overflow-hidden"
          >
            {/* Settlement Header */}
            <div className="px-5 sm:px-6 phone-landscape:px-4 pt-5 pb-4 phone-landscape:py-2.5 text-center border-b border-white/10 shrink-0">
              <div className="w-11 h-11 phone-landscape:w-8 phone-landscape:h-8 rounded-full bg-[#D4A853]/15 text-[#F5C563] flex items-center justify-center mx-auto mb-2.5 phone-landscape:mb-1">
                <Trophy className="w-5 h-5 phone-landscape:w-4 phone-landscape:h-4" aria-hidden="true" />
              </div>

              <h2 className="font-display text-2xl phone-landscape:text-lg font-black text-[#F4F1EA]">
                {battle.winner === 'DRAW'
                  ? '雙方全滅 · 平手'
                  : isOnline && onlineCtx
                    ? battle.winner === onlineCtx.yourSide
                      ? battle.format === '1v1'
                        ? '你獲得勝利！'
                        : '你的小隊獲得勝利！'
                      : battle.format === '1v1'
                        ? '對手獲勝'
                        : '敵方小隊獲勝'
                    : battle.winner === 'left'
                      ? battle.format === '1v1'
                        ? '左方獲勝！'
                        : '左方小隊獲勝！'
                      : battle.format === '1v1'
                        ? '右方獲勝！'
                        : '右方小隊獲勝！'}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1 phone-landscape:mt-0.5 font-mono-num tabular-nums">
                {battle.format} 決鬥結算 · 總回合數 {battle.round} 回合 · 戰報共 {summaryReportLogs.length} 筆
              </p>

              {battleSummaryReport && (
                <div
                  role="tablist"
                  aria-label="結算檢視切換"
                  className="mt-3 phone-landscape:mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#0D1118] p-1 border border-white/10"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={victoryModalView === 'canvas'}
                    onClick={() => setVictoryModalView('canvas')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      victoryModalView === 'canvas'
                        ? 'bg-[#D4A853]/20 text-[#F5C563] border border-[#D4A853]/45'
                        : 'text-[#94A3B8] hover:text-white border border-transparent'
                    }`}
                  >
                    <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                    總結畫布
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={victoryModalView === 'logs'}
                    onClick={() => setVictoryModalView('logs')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      victoryModalView === 'logs'
                        ? 'bg-[#D4A853]/20 text-[#F5C563] border border-[#D4A853]/45'
                        : 'text-[#94A3B8] hover:text-white border border-transparent'
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5" aria-hidden="true" />
                    對戰戰報 ({summaryReportLogs.length})
                  </button>
                  {(battle.winner === 'left' || battle.winner === 'right') && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowVictoryModal(false);
                        setVictorySpotlightDone(false);
                        setShowVictorySpotlight(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-[#CBD5E1] hover:text-white border border-transparent hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trophy className="w-3.5 h-3.5 text-[#D4A853]" aria-hidden="true" />
                      勝利特寫
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Scrollable Body: Summary Canvas or Detailed Stats + Battle Report */}
            <div className="flex-1 min-h-0 overflow-y-auto arena-scroll px-5 sm:px-6 phone-landscape:px-4 py-4 phone-landscape:py-2.5 space-y-4 phone-landscape:space-y-2.5">
              {victoryModalView === 'canvas' && battleSummaryReport ? (
                <BattleSummaryCanvas report={battleSummaryReport} />
              ) : (
                <>
              {/* Fighter Match Statistics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 phone-landscape:grid-cols-2 gap-3 phone-landscape:gap-2 text-left rounded-lg bg-[#0D1118] border border-white/10 p-3.5 phone-landscape:p-2.5 text-xs">
                <div className="space-y-3">
                  {getOrderedTeamFighterIds(battle, 'left').map((fid) => {
                    const p = battle.fighters[fid];
                    return (
                      <div key={fid}>
                        <div className="font-bold text-[#93C5FD] mb-0.5 flex items-center justify-between gap-2">
                          <span>
                            {battle.format === '1v1' ? '左方' : p.slot === 0 ? '前鋒' : '副將'} · {p.name}
                          </span>
                          <span className="font-mono-num text-[11px] text-[#94A3B8]">
                            {isFighterAlive(p) ? `殘血 ${p.hp}${p.charId === 'nitona' ? '%' : ''}` : '戰敗'}
                          </span>
                        </div>
                        <div className="font-mono-num tabular-nums text-[#CBD5E1] flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                          <span>造成傷害 {p.stats.totalDamageDealt}</span>
                          <span>護甲減傷 {p.stats.totalDamageBlocked}</span>
                          <span>出牌 {p.stats.cardsPlayed}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t sm:border-t-0 sm:border-l phone-landscape:border-t-0 phone-landscape:border-l border-white/10 pt-3 sm:pt-0 sm:pl-3 phone-landscape:pt-0 phone-landscape:pl-2.5 space-y-3 phone-landscape:space-y-2">
                  {getOrderedTeamFighterIds(battle, 'right').map((fid) => {
                    const p = battle.fighters[fid];
                    return (
                      <div key={fid}>
                        <div className="font-bold text-[#FCA5A5] mb-0.5 flex items-center justify-between gap-2">
                          <span>
                            {battle.format === '1v1' ? '右方' : p.slot === 0 ? '前鋒' : '副將'} · {p.name}
                          </span>
                          <span className="font-mono-num text-[11px] text-[#94A3B8]">
                            {isFighterAlive(p) ? `殘血 ${p.hp}${p.charId === 'nitona' ? '%' : ''}` : '戰敗'}
                          </span>
                        </div>
                        <div className="font-mono-num tabular-nums text-[#CBD5E1] flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                          <span>造成傷害 {p.stats.totalDamageDealt}</span>
                          <span>護甲減傷 {p.stats.totalDamageBlocked}</span>
                          <span>出牌 {p.stats.cardsPlayed}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Embedded Post-Battle Report */}
              <div className="rounded-lg bg-[#0D1118] border border-white/10 overflow-hidden text-left">
                <div className="px-3.5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5">
                    <ScrollText className="w-4 h-4 text-[#D4A853]" aria-hidden="true" />
                    <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                      本場對戰戰報
                    </h3>
                  </div>

                  <div
                    role="tablist"
                    aria-label="切換戰報檢視範圍"
                    className="inline-flex items-center gap-1 rounded-md bg-[#141923] p-0.5 border border-white/10"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={summaryReportTab === 'important'}
                      onClick={() => setSummaryReportTab('important')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        summaryReportTab === 'important'
                          ? 'bg-[#D4A853]/20 text-[#F5C563]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      關鍵戰報 ({importantSummaryLogs.length})
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={summaryReportTab === 'all'}
                      onClick={() => setSummaryReportTab('all')}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        summaryReportTab === 'all'
                          ? 'bg-[#D4A853]/20 text-[#F5C563]'
                          : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      完整戰報 ({summaryReportLogs.length})
                    </button>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto arena-scroll px-3.5 py-2.5 space-y-1.5">
                  {displayedSummaryLogs.length === 0 ? (
                    <p className="text-xs text-[#64748B] py-4 text-center">尚無戰報紀錄</p>
                  ) : (
                    displayedSummaryLogs.map((item) => {
                      const sideLabel =
                        item.entry.actorSide === 'left'
                          ? '左方'
                          : item.entry.actorSide === 'right'
                            ? '右方'
                            : null;
                      const sideColor =
                        item.entry.actorSide === 'left'
                          ? 'text-[#93C5FD]'
                          : item.entry.actorSide === 'right'
                            ? 'text-[#FCA5A5]'
                            : 'text-[#94A3B8]';
                      return (
                        <div
                          key={item.entry.id}
                          className={`rounded-md px-2.5 py-1.5 text-xs border ${
                            item.category === 'ko'
                              ? 'bg-[#422006]/45 border-[#F59E0B]/40'
                              : item.isImportant
                                ? 'bg-[#151C28]/80 border-white/10'
                                : 'bg-transparent border-transparent border-b-white/[0.06] rounded-none px-1'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-mono-num tabular-nums mb-0.5">
                            <span className="text-[#64748B]">R{item.entry.round}</span>
                            <span aria-hidden="true" className="text-[#475569]">·</span>
                            <span className={`font-sans font-semibold ${getCategoryTextClass(item.category)}`}>
                              {item.categoryLabel}
                            </span>
                            {sideLabel && (
                              <>
                                <span aria-hidden="true" className="text-[#475569]">·</span>
                                <span className={`font-sans ${sideColor}`}>{sideLabel}</span>
                              </>
                            )}
                          </div>
                          <p
                            className={`leading-relaxed break-words ${
                              item.category === 'ko'
                                ? 'text-[#FEF08A] font-semibold'
                                : 'text-[#CBD5E1]'
                            }`}
                          >
                            {tokenizeCombatLogMessage(item.cleanMessage).map((tok, idx) =>
                              tok.kind === 'plain' ? (
                                <React.Fragment key={idx}>{tok.text}</React.Fragment>
                              ) : (
                                <span key={idx} className={getLogTokenClass(tok.kind)}>
                                  {tok.text}
                                </span>
                              )
                            )}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
                </>
              )}
            </div>

            {/* Footer Action Buttons */}
            <div className="px-5 sm:px-6 phone-landscape:px-4 py-4 phone-landscape:py-2.5 border-t border-white/10 bg-[#10151F]/90 flex flex-col sm:flex-row phone-landscape:flex-row items-stretch sm:items-center phone-landscape:items-center gap-3 phone-landscape:gap-2 shrink-0">
              {adventureCtx && battle.winner ? (
                <button
                  type="button"
                  onClick={() => adventureCtx.onFinishStageBattle(battle.winner!, battle.round)}
                  className={`flex-1 py-3 px-5 rounded-lg text-sm font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    battle.winner === 'left'
                      ? 'bg-[#C83E37] hover:bg-[#D94A43] text-white'
                      : 'bg-[#1E293B] hover:bg-[#334155] border border-[#D4A853]/55 text-[#F4F1EA]'
                  }`}
                >
                  {battle.winner === 'left'
                    ? adventureCtx.stageIndex + 1 < adventureCtx.totalStages
                      ? `通過第 ${adventureCtx.stageIndex + 1} 關 · 前往下一關`
                      : `制霸全部 ${adventureCtx.totalStages} 關 · 登錄冒險戰績`
                    : (adventureCtx.retriesRemaining ?? 2) > 0
                      ? `挑戰失敗 · 消耗 1 次重來機會返回整裝（剩 ${adventureCtx.retriesRemaining ?? 2} 次）`
                      : '重來次數已耗盡 · 結算冒險紀錄'}
                </button>
              ) : isOnline && onlineCtx ? (
                <>
                  <button
                    type="button"
                    disabled={Boolean(myRematchVoted) || returningToSelect}
                    onClick={onlineCtx.onVoteRematch}
                    className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-bold transition-colors whitespace-nowrap ${
                      myRematchVoted
                        ? 'bg-[#059669]/80 text-white cursor-default'
                        : 'bg-[#C83E37] hover:bg-[#D94A43] disabled:opacity-60 text-white cursor-pointer'
                    }`}
                  >
                    {myRematchVoted
                      ? `已同意再戰 (${rematchVotesCount}/2)`
                      : `再戰一局 (${rematchVotesCount}/2)`}
                  </button>
                  <button
                    type="button"
                    disabled={returningToSelect}
                    onClick={handleOnlineBackToSelect}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#1E293B] hover:bg-[#334155] disabled:opacity-60 border border-[#D4A853]/45 text-[#F4F1EA] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {returningToSelect ? '返回選擇角色畫面中…' : '回到選擇角色畫面'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRematch}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#C83E37] hover:bg-[#D94A43] text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    再戰一局
                  </button>
                  <button
                    type="button"
                    onClick={onBackToSelect}
                    className="flex-1 py-2.5 px-4 rounded-lg bg-[#1E293B] hover:bg-[#334155] border border-[#D4A853]/45 text-[#F4F1EA] text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    回到選擇角色畫面
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Roencest Origin Peek Selection Modal */}
      {!isIntroPending && isWaitingOnHumanVision && pendingShulkFighter && !isLiCinematicBusy && (() => {
        const enemySide = getEnemySide(pendingShulkFighter.side);
        const livingEnemies = getOrderedTeamFighterIds(battle, enemySide)
          .map((eid) => battle.fighters[eid])
          .filter((e) => isFighterAlive(e));
        const effectiveTarget =
          livingEnemies.find((e) => e.id === visionTargetId) ?? livingEnemies[0];
        const allowedTypes = getAllowedShulkVisionTypes(pendingShulkFighter);
        const effectiveVisionType = allowedTypes.includes(visionTypeChoice)
          ? visionTypeChoice
          : allowedTypes[0];
        const visionOptions: {
          type: ShulkVisionType;
          label: string;
          desc: string;
          accent: string;
        }[] = [
          {
            type: 'attack',
            label: '攻擊',
            desc: '這 2 回合主動造成傷害時，傷害無效並永久提升自身 5% 攻擊力',
            accent: 'border-[#EF4444]/80 bg-[#7F1D1D]/45 text-[#FECACA]',
          },
          {
            type: 'heal',
            label: '回復',
            desc: '本回合主動出牌回復生命時，回復無效並永久提升 75 生命上限且回復 75 生命',
            accent: 'border-[#34D399]/80 bg-[#064E3B]/45 text-[#A7F3D0]',
          },
          {
            type: 'speed',
            label: '速度',
            desc: '本回合主動出牌改變當下或 2 回合內自身速度時，改速無效並永久提升自身速度 1.5（不四捨五入）',
            accent: 'border-[#38BDF8]/80 bg-[#0C4A6E]/45 text-[#BAE6FD]',
          },
        ];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 phone-landscape:p-2 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg max-h-[90dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#141923] border border-[#38BDF8]/65 p-5 phone-landscape:p-3.5 shadow-2xl space-y-4 phone-landscape:space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#38BDF8] mb-1">
                    <Eye className="w-4 h-4" aria-hidden="true" />
                    <span>
                      第 {battle.round} 回合 · 被動發動（
                      {pendingShulkFighter.side === 'left' ? '左方' : '右方'}）
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                    {pendingShulkFighter.name} · 本源窺探
                  </h3>
                  <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                    凝視懷錶指定一名對手並窺探封鎖屬性（每回合開始時啟動、每回合最多觸發一次、不可連選相同屬性）；選擇結果不會顯示於介面上，對手無法得知。
                  </p>
                </div>
              </div>

              {/* Target selection */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#CBD5E1]">1. 選擇窺探對手</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {livingEnemies.map((enemy) => {
                    const selected = effectiveTarget?.id === enemy.id;
                    return (
                      <button
                        key={enemy.id}
                        type="button"
                        onClick={() => setVisionTargetId(enemy.id as FighterId)}
                        className={`min-h-[46px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0C4A6E]/65 border-[#38BDF8] text-[#F4F1EA]'
                            : 'bg-[#0D1118] border-white/15 text-[#CBD5E1] hover:border-[#38BDF8]/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span>
                            {battle.format === '2v2'
                              ? `${enemy.slot === 0 ? '前鋒' : '副將'} · `
                              : ''}
                            {enemy.name}
                          </span>
                          <span className="font-mono-num text-[#F5C563]">速 {enemy.speed}</span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#94A3B8] mt-0.5">
                          生命 {enemy.hp}/{enemy.maxHp} · 手牌 {enemy.hand.length}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Vision attribute selection */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-[#CBD5E1]">2. 選擇窺探封鎖屬性</div>
                <div className="grid grid-cols-1 gap-2">
                  {visionOptions.map((opt) => {
                    const isLocked = pendingShulkFighter.lastVisionType === opt.type;
                    const selected = !isLocked && effectiveVisionType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        disabled={isLocked}
                        onClick={() => setVisionTypeChoice(opt.type)}
                        className={`min-h-[48px] px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                          isLocked
                            ? 'bg-[#0A0D12] border-white/5 text-[#475569] cursor-not-allowed opacity-60'
                            : selected
                              ? `${opt.accent} cursor-pointer`
                              : 'bg-[#0D1118] border-white/15 text-[#CBD5E1] hover:border-white/35 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold">{opt.label}</span>
                          {isLocked && (
                            <span className="text-[11px] font-medium text-[#94A3B8] whitespace-nowrap">
                              上次已選・本次不可連選
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] opacity-90 mt-0.5">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={!effectiveTarget || pendingSwap || Boolean(pendingCardUid)}
                onClick={() => {
                  if (!effectiveTarget || !pendingShulkId) return;
                  handleSubmitShulkVision(
                    pendingShulkId,
                    effectiveTarget.id as FighterId,
                    effectiveVisionType
                  );
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[#0284C7] hover:bg-[#0EA5E9] disabled:opacity-60 text-white font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                {pendingSwap
                  ? '窺探同步中…'
                  : `確定窺探（${effectiveTarget?.name ?? ''} · ${
                      visionOptions.find((o) => o.type === effectiveVisionType)?.label ?? ''
                    }）`}
              </button>
            </motion.div>
          </div>
        );
      })()}

      {/* Ailan Daylily Realm Imprisonment Modal */}
      {!isIntroPending &&
        isWaitingOnHumanImprison &&
        pendingImprisonAilanFighter &&
        !isLiCinematicBusy &&
        !pendingImprisonNeedsCinematic &&
        (() => {
        const enemySide = getEnemySide(pendingImprisonAilanFighter.side);
        const targetableEnemies = getTargetableTeamFighters(battle, enemySide);
        const effectiveTarget =
          targetableEnemies.find((e) => e.id === imprisonTargetId) ?? targetableEnemies[0];

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-2 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0.35, scale: 0.97, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-lg max-h-[90dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#13151B] border border-[#E2E8F0]/75 p-5 phone-landscape:p-3.5 shadow-2xl space-y-4 phone-landscape:space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F59E0B] mb-1">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>
                      第 {battle.round} 回合 · 日光蘭之境觸發（
                      {pendingImprisonAilanFighter.side === 'left' ? '左方' : '右方'}）
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                    {pendingImprisonAilanFighter.name} · 日光蘭禁錮
                  </h3>
                  <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                    艾蘭進入深淵沉眠，請指定一名可選取的敵方角色予以「禁錮」；該目標在艾蘭復活前無法行動、無法被指定為目標，且無法觸發任何被動效果。
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#E2E8F0]">選擇禁錮對手</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {targetableEnemies.map((enemy) => {
                    const selected = effectiveTarget?.id === enemy.id;
                    return (
                      <button
                        key={enemy.id}
                        type="button"
                        onClick={() => setImprisonTargetId(enemy.id as FighterId)}
                        className={`min-h-[50px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#27272A]/85 border-[#FFFFFF] text-[#F4F1EA] shadow-[0_0_14px_rgba(255,255,255,0.22)]'
                            : 'bg-[#0D1118] border-white/15 text-[#CBD5E1] hover:border-[#E2E8F0]/55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold">
                          <span>
                            {battle.format === '2v2'
                              ? `${enemy.slot === 0 ? '前鋒' : '副將'} · `
                              : ''}
                            {enemy.name}
                          </span>
                          <span className="font-mono-num text-[#F5C563]">速 {enemy.speed}</span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#94A3B8] mt-0.5">
                          生命 {enemy.hp}/{enemy.maxHp} · 手牌 {enemy.hand.length}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={!effectiveTarget || pendingSwap || Boolean(pendingCardUid)}
                onClick={() => {
                  if (!effectiveTarget || !pendingImprisonAilanId) return;
                  handleSubmitAilanImprison(pendingImprisonAilanId, effectiveTarget.id as FighterId);
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[#E2E8F0] hover:bg-white disabled:opacity-60 text-[#09090B] font-display font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                {pendingSwap
                  ? '禁錮同步中…'
                  : `確定禁錮（${effectiveTarget?.name ?? ''}）`}
              </button>
            </motion.div>
          </div>
        );
      })()}
      {/* Luoluowei Blind-Guess Card Selection Modal */}
      {luoGuessModalCard &&
        !battle.winner &&
        (() => {
          const modalActor = getCombatant(battle, luoGuessModalCard.fighterId);
          if (!modalActor || modalActor.charId !== 'luoluowei') return null;
          const delusionCharges = modalActor.luoDelusionCharges ?? 0;
          const hasDouble = Boolean(modalActor.luoDoubleGuessNext);
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-2 backdrop-blur-sm"
              onClick={() => setLuoGuessModalCard(null)}
            >
              <motion.div
                initial={{ opacity: 0.35, scale: 0.97, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="洛洛薇 · 心盲妄想猜牌"
                className="w-full max-w-lg max-h-[90dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#13151B] border border-[#94A3B8]/65 p-5 phone-landscape:p-3.5 shadow-2xl space-y-4 phone-landscape:space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#CBD5E1] mb-1">
                      <EyeOff className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
                      <span>心盲妄想 · 背面手牌猜測</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                      請猜測此張背面手牌的名稱
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                      若猜測正確即發動該牌效果；若猜測錯誤則無效果並直接丟棄。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLuoGuessModalCard(null)}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="取消猜牌"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {(delusionCharges > 0 || hasDouble || modalActor.luoEliminateWrongNext) && (
                  <div className="flex flex-wrap gap-2 text-xs">
                    {delusionCharges > 0 && (
                      <div className="flex-1 min-w-[200px] rounded-lg border border-[#8B5CF6]/55 bg-[#2E1065]/45 px-3 py-2 text-[#EDE9FE]">
                        <strong>妄想成真生效中（剩 {delusionCharges} 次）</strong>：無論實際牌面為何，本次選定之牌將強制變為你猜測的牌面並判定猜對！
                      </div>
                    )}
                    {hasDouble && (
                      <div className="flex-1 min-w-[200px] rounded-lg border border-[#E2E8F0]/55 bg-white/10 px-3 py-2 text-[#F8FAFC]">
                        <strong>心如明鏡預備</strong>：本次猜測正確可獲得雙倍效果（猜錯將直接消失）。
                      </div>
                    )}
                    {modalActor.luoEliminateWrongNext && (
                      <div className="flex-1 min-w-[200px] rounded-lg border border-[#F59E0B]/55 bg-[#78350F]/45 px-3 py-2 text-[#FEF3C7]">
                        <strong>直覺排除生效</strong>：因上次猜錯，系統已自動為此牌刪去一個錯誤選項。
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2.5">
                  {getEffectiveLuoluoweiGuessDefs(battleDifficulty).filter((guessDef) => {
                    const eliminatedId =
                      modalActor.luoEliminatedGuessByCardUid?.[luoGuessModalCard.cardUid];
                    return !(modalActor.luoEliminateWrongNext && eliminatedId === guessDef.id);
                  }).map((guessDef) => {
                    const gropeHeal = Math.round(modalActor.maxHp * 0.12);
                    const gropeDmg = Math.round(modalActor.maxHp * 0.1);
                    const pointBarrier = Math.round(modalActor.maxHp * 0.12);
                    const mult = hasDouble ? 2 : 1;
                    const dynamicHint =
                      guessDef.id === 'luo_grope'
                        ? `預估猜對：回 ${gropeHeal * mult} 命，對敵方前鋒造成 ${gropeDmg * mult} 傷`
                        : guessDef.id === 'luo_point'
                          ? `預估猜對：獲 ${pointBarrier * mult} 屏障(2T)，降低敵方副將（1v1 對敵人）下次傷害 50%`
                          : '預估猜對：下回合免費換位，並使下次猜對獲得雙倍效果';
                    return (
                      <button
                        key={guessDef.id}
                        type="button"
                        onClick={() => {
                          const { fighterId, cardUid } = luoGuessModalCard;
                          setLuoGuessModalCard(null);
                          executePlay(fighterId, cardUid, undefined, guessDef.id as LuoGuessDefId);
                        }}
                        className="w-full rounded-xl border border-white/15 bg-[#0C1018] hover:bg-[#161E2E] hover:border-[#F5C563]/75 p-3.5 text-left transition-all cursor-pointer group"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-base font-bold text-[#F4F1EA] group-hover:text-[#F5C563]">
                            【{guessDef.name}】
                          </span>
                          <span className="font-mono-num text-[11px] font-bold text-[#93C5FD]">
                            {cardDetailMode === 'concise'
                              ? stripNumericDescriptions(guessDef.traitLabel) || '盲手臆測'
                              : guessDef.traitLabel ?? '盲手臆測'}
                          </span>
                        </div>
                        <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                          {cardDetailMode === 'concise'
                            ? guessDef.briefDescription ?? getConciseCardSummary(guessDef)
                            : guessDef.summary}
                        </p>
                        {cardDetailMode === 'detailed' && (
                          <p className="text-[11px] font-mono-num text-[#F5C563] mt-1.5">
                            {dynamicHint}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          );
        })()}

      {/* Nitona Ghost Burial (幽魂陪葬) Seal Count Selection Modal */}
      {nitBurialModalCard &&
        !battle.winner &&
        (() => {
          const modalActor = getCombatant(battle, nitBurialModalCard.fighterId);
          if (!modalActor || modalActor.isSummon) return null;
          const livingMate =
            battle.format === '2v2'
              ? getTeamFighterIds(modalActor.side, battle.format)
                  .map((fid) => battle.fighters[fid])
                  .find((m) => m.id !== modalActor.id && isFighterAlive(m))
              : undefined;
          const maxSealable = livingMate
            ? livingMate.hand.filter((c) => !isCardPyramidSealed(c)).length
            : 0;
          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 phone-landscape:p-2 backdrop-blur-sm"
              onClick={() => setNitBurialModalCard(null)}
            >
              <motion.div
                initial={{ opacity: 0.35, scale: 0.97, y: 6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label="妮托娜 · 幽魂陪葬選擇封印張數"
                className="w-full max-w-md max-h-[90dvh] phone-landscape:max-h-[94dvh] overflow-y-auto arena-scroll rounded-xl bg-[#14171F] border border-[#F59E0B]/65 p-5 phone-landscape:p-3.5 shadow-2xl space-y-4 phone-landscape:space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FBBF24] mb-1">
                      <Lock className="w-4 h-4 text-[#F59E0B]" aria-hidden="true" />
                      <span>幽魂陪葬 · 選擇封印隊友手牌張數</span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F4F1EA]">
                      要將 {livingMate?.name ?? '隊友'} 幾張隨機牌封入金字塔？
                    </h3>
                    <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
                      被封印的手牌於本回合內無法打出也無法丟棄（不影響白影流光萬破敵）；每封印 1 張可立即恢復自身 10% 日光能量，並恢復該隊友 10% 已損失生命。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNitBurialModalCard(null)}
                    className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="取消施放"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {Array.from({ length: maxSealable + 1 }, (_, k) => k).map((count) => {
                    const healPct = count * 10;
                    const mateMissingHp = livingMate
                      ? Math.max(0, livingMate.maxHp - livingMate.hp)
                      : 0;
                    const mateHealRaw = Math.round(mateMissingHp * 0.1 * count);
                    const mateEffectiveMissing =
                      livingMate?.charId === 'vivian_anastasia' && !livingMate.isSummon
                        ? Math.max(0, 450 - (livingMate.vivianHp ?? 0))
                        : mateMissingHp;
                    const estMateHeal =
                      livingMate?.charId === 'vivian_anastasia' && !livingMate.isSummon
                        ? (livingMate.vivianHp ?? 0) > 0
                          ? Math.min(mateHealRaw, mateEffectiveMissing)
                          : 0
                        : Math.min(mateHealRaw, mateMissingHp);
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          const { fighterId, cardUid } = nitBurialModalCard;
                          setNitBurialModalCard(null);
                          executePlay(fighterId, cardUid, undefined, undefined, count);
                        }}
                        className="w-full rounded-xl border border-white/15 bg-[#0C1018] hover:bg-[#1E1A12] hover:border-[#F59E0B]/80 p-3.5 text-left transition-all cursor-pointer flex items-center justify-between gap-3 group"
                      >
                        <div>
                          <div className="font-display text-base font-bold text-[#F4F1EA] group-hover:text-[#FBBF24]">
                            {count === 0 ? '不封印任何手牌（0 張）' : `隨機封印 ${count} 張隊友手牌`}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">
                            {count === 0
                              ? '僅消耗此牌，不封鎖隊友手牌'
                              : `${livingMate?.name ?? '隊友'}將有 ${count} 張隨機未封印手牌被封入金字塔`}
                          </div>
                        </div>
                        <div className="flex flex-col items-end text-right whitespace-nowrap">
                          <span className="font-mono-num text-xs font-bold text-[#34D399]">
                            自身 +{healPct}% 日光
                          </span>
                          {count > 0 && livingMate && (
                            <span className="font-mono-num text-[11px] font-semibold text-sky-300">
                              隊友 +{count * 10}% 已損命（約 +{estMateHeal}）
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          );
        })()}

      {adventureCtx && isLiCinematicBusy && (
        <button
          type="button"
          onClick={skipActiveAdventureCinematic}
          className="fixed top-4 right-4 z-[240] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B0E14]/90 hover:bg-[#1E293B] border border-[#D4A853]/75 text-xs sm:text-sm font-bold text-[#F5C563] shadow-2xl backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap"
        >
          <FastForward className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>跳過奧義動畫</span>
        </button>
      )}

      <AchievementToast
        achievements={unlockedAchievementsToast}
        onDismiss={() => setUnlockedAchievementsToast([])}
      />
    </div>
  );
};
