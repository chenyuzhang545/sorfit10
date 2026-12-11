import {
  ANASTASIA_STANCE_PORTRAIT_URL,
  CELESA_SUMMON_META,
  CHARACTERS,
  DAI_CAPACITOR_COMBOS,
  ENDARAT_HELL_PORTRAIT_URL,
  LUOLUOWEI_GUESS_CARD_DEFS,
} from '../data/characters.ts';
import {
  getEffectiveAkatsukiEdgeDeck,
  getEffectiveAnastasiaChaosDeck,
  getEffectiveDeckSpec,
  getEffectiveEndaratHellDeck,
  normalizeDifficulty,
} from '../data/difficultyRules.ts';
import {
  ALL_FIGHTER_IDS,
} from '../types/game.ts';
import type {
  AdventureClimateProfile,
  BattleFormat,
  BattleState,
  CapacitorChoice,
  CapacitorSymbol,
  CardDefinition,
  CardInstance,
  CharacterId,
  ClimateDayPhase,
  ClimateMoonState,
  ClimateRainState,
  CombatActionAudioType,
  CombatAudioEvent,
  CombatLogEntry,
  CombatantId,
  FighterId,
  FloatingEffect,
  GameDifficulty,
  LuoGuessDefId,
  PlayerSide,
  PlayerState,
  SceneClimateState,
  ShulkVisionType,
  SummonKind,
} from '../types/game.ts';
import {
  getAnastasiaClimateMultiplier,
  getClimateHeadline,
  getDayPhaseLabel,
  getKarmaClimateMultiplier,
  getMeteorShowerDamageRatio,
  getRainLabel,
  isBlazingSun,
  isDayClimate,
  isEternalNight,
  isFullMoon,
  isMoonlessNight,
  isNightClimate,
  isRainClimate,
  isStormClimate,
} from '../utils/climate.ts';

interface ActiveCardVisionContext {
  state: BattleState;
  actorId: CombatantId;
  triggeredAttack: boolean;
  triggeredHeal: boolean;
  shulkDeputyDamageBoost?: boolean;
}

interface ActiveCardKarmaTracker {
  state: BattleState;
  actorId: CombatantId;
  cardDamageTakenByFighter: Record<string, number>;
  attackedTargetIds: Set<CombatantId>;
  startedWithKarmaAttackCurse: boolean;
  consumedKarmaAttackCurse: boolean;
  emittedKarmaCurseFx: boolean;
  startedWithAilanDeathPriceAtkBoostPct: number;
  consumedAilanDeathPriceAtkBoost: boolean;
  emittedAilanAtkBoostFx: boolean;
  startedWithLuoDmgHalved: boolean;
  consumedLuoDmgHalved: boolean;
  emittedLuoDmgHalvedFx: boolean;
}

let activeCardVisionCtx: ActiveCardVisionContext | null = null;
let activeCardKarmaTracker: ActiveCardKarmaTracker | null = null;
let isReflectingEyeForEye = false;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

function makeAudioEvent(actionType: CombatActionAudioType): CombatAudioEvent {
  return {
    id: nextUid('aud'),
    actionType,
    variantSeed: Math.floor(Math.random() * 4),
  };
}

function resolvePrimaryCardAudioType(
  charId: CharacterId,
  card: CardInstance,
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean },
  triggeredStanceSwitch: boolean,
  cardFizzled: boolean,
  effects: FloatingEffect[]
): CombatActionAudioType {
  if (triggeredStanceSwitch) return 'stance_switch';
  if (cardFizzled) return 'status_debuff';
  if (card.category === 'ultimate') return 'ultimate';

  if (card.category === 'attack') {
    if (
      charId === 'calaway' ||
      card.defId === 'summon_mg_strafe' ||
      card.defId === 'summon_suppress_fire' ||
      card.defId === 'summon_t75_mg'
    ) {
      return 'attack_gunshot';
    }
    if (charId === 'li') return 'attack_water';
    if (
      charId === 'idiyas' ||
      card.defId === 'kag_kunai' ||
      card.defId === 'kag_ambush' ||
      card.defId === 'end_high_speed_assassinate'
    ) {
      return 'attack_pierce';
    }
    if (charId === 'yuyuchen' || charId === 'shulk') return 'attack_arcane';
    if (
      soundFlags.heavy ||
      charId === 'sotetsu' ||
      card.defId === 'end_dark_charge' ||
      card.defId === 'end_demon_grasp' ||
      card.defId === 'summon_mortar_fire' ||
      card.defId === 'summon_high_artillery'
    ) {
      return 'attack_heavy';
    }
    return 'attack_slash';
  }

  if (card.category === 'defense') {
    if (card.defId === 'kag_mist' || card.defId === 'shulk_jump') {
      return 'defense_dodge';
    }
    if (
      card.defId === 'aki_iai_flash' ||
      card.defId === 'sot_ironwall' ||
      card.defId === 'li_water_sleeve' ||
      card.defId === 'karma_eye_for_eye'
    ) {
      return 'defense_parry';
    }
    return 'defense_guard';
  }

  // Buff / utility cards
  const hasHeal = effects.some((e) => e.tone === 'heal');
  if (
    hasHeal ||
    card.defId === 'idy_prayer' ||
    card.defId === 'idy_supplication' ||
    card.defId === 'li_clear_spring' ||
    card.defId === 'karma_curse_ritual' ||
    card.defId === 'manas_forest_guide' ||
    card.defId === 'manas_white_blossom' ||
    card.defId === 'manas_fallen_leaves' ||
    card.defId === 'lus_gentle_light' ||
    card.defId === 'celesa_emergency_repair'
  ) {
    return 'buff_heal';
  }
  if (card.defId === 'luo_miss') {
    return 'status_debuff';
  }
  if (card.defId === 'luo_point') {
    return 'defense_guard';
  }
  if (card.defId === 'luo_grope') {
    return 'attack_arcane';
  }
  if (card.defId === 'luo_clear_mirror') {
    return 'buff_power';
  }
  if (card.defId === 'karma_blood_debt' || card.defId === 'lus_silver_omen') {
    return 'attack_arcane';
  }
  const hasSpeedUp = effects.some((e) => e.tone === 'speedUp');
  if (
    hasSpeedUp ||
    card.defId === 'kag_shadowstep' ||
    card.defId === 'cal_gallop' ||
    card.defId === 'li_wave_stride' ||
    card.defId === 'shulk_speed' ||
    card.defId === 'end_march'
  ) {
    return 'buff_speed';
  }
  const hasDebuff = effects.some((e) => e.tone === 'debuff' || e.tone === 'speedDown');
  if (hasDebuff) {
    return 'status_debuff';
  }
  return 'buff_power';
}

function buildCardAudioEvents(
  actor: PlayerState,
  card: CardInstance,
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean },
  triggeredStanceSwitch: boolean,
  cardFizzled: boolean,
  effects: FloatingEffect[]
): CombatAudioEvent[] {
  const events: CombatAudioEvent[] = [];
  const primaryType = resolvePrimaryCardAudioType(
    actor.charId,
    card,
    soundFlags,
    triggeredStanceSwitch,
    cardFizzled,
    effects
  );

  events.push(makeAudioEvent(primaryType));

  if (soundFlags.parry && primaryType !== 'defense_parry') {
    events.push(makeAudioEvent('defense_parry'));
  } else if (
    primaryType !== 'defense_dodge' &&
    effects.some((e) => e.tone === 'parry' && e.text.includes('閃避'))
  ) {
    events.push(makeAudioEvent('defense_dodge'));
  }

  if (primaryType !== 'buff_heal' && effects.some((e) => e.tone === 'heal')) {
    events.push(makeAudioEvent('buff_heal'));
  }

  if (
    card.category === 'attack' &&
    !cardFizzled &&
    effects.some((e) => e.tone === 'debuff')
  ) {
    events.push(makeAudioEvent('status_debuff'));
  }

  return events;
}

function appendEndAudioEvents(
  state: BattleState,
  aliveBefore: Record<FighterId, boolean>,
  events: CombatAudioEvent[]
): CombatAudioEvent[] {
  const newlyKoIds = getAllFighterIds(state.format).filter(
    (fid) => aliveBefore[fid] && !isFighterAlive(state.fighters[fid])
  );
  if (newlyKoIds.length > 0 || state.winner) {
    events.push(makeAudioEvent('ko'));
  }

  if (state.winner === 'left' || state.winner === 'right') {
    events.push(makeAudioEvent('victory'));
  }

  return events;
}

function captureAliveSnapshot(state: BattleState): Record<FighterId, boolean> {
  return {
    left_0: isFighterAlive(state.fighters.left_0),
    left_1: isFighterAlive(state.fighters.left_1),
    right_0: isFighterAlive(state.fighters.right_0),
    right_1: isFighterAlive(state.fighters.right_1),
  };
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildDeckFromSpecs(specs: CardDefinition[]): CardInstance[] {
  const cards: CardInstance[] = [];
  for (const spec of specs) {
    for (let i = 0; i < spec.count; i++) {
      cards.push({
        uid: nextUid(spec.id),
        defId: spec.id,
        name: spec.name,
        category: spec.category,
        summary: spec.summary,
        briefDescription: spec.briefDescription,
        description: spec.description,
        traitLabel: spec.traitLabel,
        colorTheme: spec.colorTheme,
        capacitorSymbol: spec.capacitorSymbol,
      });
    }
  }
  return shuffleArray(cards);
}

export function buildDeck(
  charId: CharacterId,
  difficulty: GameDifficulty = 'normal'
): CardInstance[] {
  return buildDeckFromSpecs(getEffectiveDeckSpec(charId, difficulty));
}

export function isFighterAlive(player: PlayerState): boolean {
  if (!player || player.benched) return false;
  return player.hp > 0 || (player.charId === 'endarat' && player.stance === 'knight');
}

export function isFighterImprisoned(player: PlayerState): boolean {
  return Boolean(player?.imprisonedByAilanId) && isFighterAlive(player);
}

export function isFighterTargetable(player: PlayerState): boolean {
  return isFighterAlive(player) && !isFighterImprisoned(player);
}

export function canFighterTriggerPassive(player: PlayerState): boolean {
  return isFighterAlive(player) && !isFighterImprisoned(player) && !player.isSummon;
}

export function getOwnerLivingSummons(state: BattleState, ownerId: CombatantId): PlayerState[] {
  return Object.values(state.summons ?? {}).filter(
    (s) => s.summonOwnerId === ownerId && isFighterAlive(s)
  );
}

export function hasLivingSummons(state: BattleState, ownerId: CombatantId): boolean {
  return getOwnerLivingSummons(state, ownerId).length > 0;
}

export function getTeamLivingSummons(state: BattleState, side: PlayerSide): PlayerState[] {
  return Object.values(state.summons ?? {}).filter(
    (s) => s.side === side && isFighterAlive(s)
  );
}

export function isCombatantSelectableAsEnemyTarget(
  _state: BattleState,
  combatant: PlayerState
): boolean {
  if (!combatant || !isFighterTargetable(combatant)) return false;
  return true;
}

export function getTargetableEnemyCombatants(
  state: BattleState,
  enemySide: PlayerSide
): PlayerState[] {
  const mainTargets = getTeamFighterIds(enemySide, state.format)
    .map((id) => state.fighters[id])
    .filter((f) => isCombatantSelectableAsEnemyTarget(state, f));
  const summonTargets = getTeamLivingSummons(state, enemySide);
  return [...mainTargets, ...summonTargets];
}

export function getAllLivingCombatants(state: BattleState): PlayerState[] {
  const main = getAllFighterIds(state.format)
    .map((id) => state.fighters[id])
    .filter(isFighterAlive);
  const summons = Object.values(state.summons ?? {}).filter(isFighterAlive);
  return [...main, ...summons];
}

export function getTargetableTeamFighters(state: BattleState, side: PlayerSide): PlayerState[] {
  return getTeamFighterIds(side, state.format)
    .map((id) => state.fighters[id])
    .filter(isFighterTargetable);
}

export function getTotalBarrier(player: PlayerState): number {
  return player.timedModifiers
    .filter((m) => m.type === 'barrier' && m.amount > 0)
    .reduce((sum, m) => sum + m.amount, 0);
}

export function isAllySupportCardDef(defId: string): boolean {
  return (
    defId === 'idy_prayer' ||
    defId === 'idy_supplication' ||
    defId === 'manas_forest_guide' ||
    defId === 'manas_along_stream' ||
    defId === 'manas_white_blossom' ||
    defId === 'manas_fallen_leaves' ||
    defId === 'manas_seed_of_hope' ||
    defId === 'manas_forest_breeze' ||
    defId === 'va_otherworld_support'
  );
}

const ENEMY_TARGETING_CARD_DEFS = new Set([
  'aki_battou',
  'aki_three_step',
  'aki_full_moon',
  'aki_chasing_flash',
  'sot_cleave',
  'sot_crush',
  'sot_charge',
  'sot_mountain',
  'kag_twin_slash',
  'kag_kunai',
  'kag_ambush',
  'kag_shunpo',
  'idy_lance',
  'idy_shield_bash',
  'end_dark_charge',
  'end_night_slash',
  'end_high_speed_assassinate',
  'end_hell_cleave',
  'end_demon_grasp',
  'cal_fire',
  'cal_gallop',
  'yuy_eternal_duel',
  'yuy_abstract',
  'yuy_flash_strike',
  'shulk_monado_slash',
  'li_waterfall_slash',
  'li_spring_flash',
  'li_azure_silver_blade',
  'ailan_styx_crossing',
  'ine_opening',
  'ine_thrust',
  'ine_uppercut',
  'ine_starbreaker',
  'nit_triangle_tomb',
  'dai_gear_slash',
  'va_conservation_arrow',
  'va_turbulent_scout',
  'summon_mg_strafe',
  'summon_mortar_fire',
  'summon_suppress_fire',
  'summon_t75_mg',
  'summon_high_artillery',
  'summon_self_destruct',
]);

export function isCardPyramidSealed(card: Pick<CardInstance, 'pyramidSealedRounds'>): boolean {
  return (card.pyramidSealedRounds ?? 0) > 0;
}

export function isCardBlockedByPyramid(
  card: Pick<CardInstance, 'defId' | 'pyramidSealedRounds'>
): boolean {
  return isCardPyramidSealed(card) && card.defId !== 'idy_white_shadow';
}

export function hasAnyPyramidSealedCard(player: Pick<PlayerState, 'hand'>): boolean {
  return player.hand.some((c) => isCardPyramidSealed(c));
}

export function getNitonaEnergyLossFromDamage(damage: number): number {
  const dmg = Math.max(0, Math.round(damage));
  if (dmg <= 15) return 1;
  if (dmg <= 40) return 3;
  if (dmg <= 90) return 8;
  if (dmg <= 150) return 15;
  return 25;
}

const LI_DISCARD_TO_WATERFALL_DEFS = new Set([
  'li_water_sleeve',
  'li_wave_stride',
  'li_clear_spring',
]);

export function isEnemyTargetingCardDef(defId: string): boolean {
  return ENEMY_TARGETING_CARD_DEFS.has(defId);
}

export function getAllFighterIds(format: BattleFormat = '2v2'): FighterId[] {
  return format === '1v1' ? ['left_0', 'right_0'] : ALL_FIGHTER_IDS;
}

export function getTeamFighterIds(
  side: PlayerSide,
  format: BattleFormat = '2v2'
): FighterId[] {
  if (format === '1v1') {
    return [side === 'left' ? 'left_0' : 'right_0'];
  }
  return side === 'left' ? ['left_0', 'left_1'] : ['right_0', 'right_1'];
}

export function getEnemySide(side: PlayerSide): PlayerSide {
  return side === 'left' ? 'right' : 'left';
}

export function getLivingTeamFighters(state: BattleState, side: PlayerSide): PlayerState[] {
  return getTeamFighterIds(side, state.format)
    .map((id) => state.fighters[id])
    .filter(isFighterAlive);
}

export function getVanguardFighterId(state: BattleState, side: PlayerSide): FighterId {
  const teamIds = getTeamFighterIds(side, state.format);
  const targetable = teamIds.map((id) => state.fighters[id]).filter(isFighterTargetable);
  if (targetable.length > 0) {
    const vanguard = targetable.find((f) => f.slot === 0);
    return vanguard ? (vanguard.id as FighterId) : (targetable[0].id as FighterId);
  }
  const living = teamIds.map((id) => state.fighters[id]).filter(isFighterAlive);
  if (living.length === 0) return teamIds[0];
  const vanguard = living.find((f) => f.slot === 0);
  return vanguard ? (vanguard.id as FighterId) : (living[0].id as FighterId);
}

export function getOrderedTeamFighterIds(state: BattleState, side: PlayerSide): FighterId[] {
  const teamIds = getTeamFighterIds(side, state.format);
  if (state.format === '1v1') return teamIds;
  return [...teamIds].sort((a, b) => state.fighters[a].slot - state.fighters[b].slot);
}

function ensureLivingVanguard(state: BattleState, side: PlayerSide) {
  if (state.format !== '2v2') return;
  const teamIds = getTeamFighterIds(side, state.format);
  const f0 = state.fighters[teamIds[0]];
  const f1 = state.fighters[teamIds[1]];
  const alive0 = isFighterAlive(f0);
  const alive1 = isFighterAlive(f1);
  if (alive0 && !alive1 && f0.slot !== 0) {
    state.fighters[teamIds[0]] = { ...f0, slot: 0 };
    state.fighters[teamIds[1]] = { ...f1, slot: 1 };
  } else if (alive1 && !alive0 && f1.slot !== 0) {
    state.fighters[teamIds[1]] = { ...f1, slot: 0 };
    state.fighters[teamIds[0]] = { ...f0, slot: 1 };
  }
}

export function getDefaultTargetId(
  state: BattleState,
  side: PlayerSide,
  preferredId?: CombatantId,
  _allowDeputy = true
): CombatantId {
  const enemySide = getEnemySide(side);
  const selectable = getTargetableEnemyCombatants(state, enemySide);
  if (preferredId && selectable.some((c) => c.id === preferredId)) {
    return preferredId;
  }
  if (state.format === '2v2') {
    const vanguardId = getVanguardFighterId(state, enemySide);
    const vanguard = state.fighters[vanguardId];
    if (isCombatantSelectableAsEnemyTarget(state, vanguard)) {
      return vanguardId;
    }
    if (vanguard?.charId === 'celesa') {
      const vgSummons = getOwnerLivingSummons(state, vanguard.id);
      if (vgSummons.length > 0) return vgSummons[0].id;
    }
  }
  if (selectable.length > 0) return selectable[0].id;
  const enemyIds = getTeamFighterIds(enemySide, state.format);
  const livingEnemy = enemyIds.find((id) => isFighterAlive(state.fighters[id]));
  return livingEnemy ?? enemyIds[0];
}

export function getDefaultAllyTargetId(
  state: BattleState,
  side: PlayerSide,
  preferredId?: FighterId,
  fallbackId?: CombatantId
): FighterId {
  const teamIds = getTeamFighterIds(side, state.format);
  if (preferredId && teamIds.includes(preferredId) && isFighterAlive(state.fighters[preferredId])) {
    return preferredId;
  }
  if (
    fallbackId &&
    !fallbackId.startsWith('summon_') &&
    teamIds.includes(fallbackId as FighterId) &&
    isFighterAlive(state.fighters[fallbackId as FighterId])
  ) {
    return fallbackId as FighterId;
  }
  const livingAlly = teamIds.find((id) => isFighterAlive(state.fighters[id]));
  return livingAlly ?? teamIds[0];
}

export function isAnastasiaFrontMode(player?: PlayerState | null): boolean {
  return Boolean(
    player &&
      !player.isSummon &&
      player.charId === 'vivian_anastasia' &&
      player.twinMode === 'anastasia' &&
      (player.anastasiaHp ?? 0) > 0
  );
}

export function hasLivingAnastasiaOnField(state: BattleState): boolean {
  return getAllFighterIds(state.format).some((fid) => {
    const f = state.fighters[fid];
    return Boolean(
      f &&
        !f.benched &&
        f.charId === 'vivian_anastasia' &&
        isFighterAlive(f) &&
        (f.anastasiaHp ?? 0) > 0
    );
  });
}

export function buildNegativeMirrorCombatant(main: PlayerState): PlayerState {
  return {
    ...main,
    isNegativeMirror: true,
    armor: 0,
    baseArmorClearedThisRound: true,
    sotetsuArmorLostRemainder: 0,
    sotetsuHealRecorded: 0,
    halfDamageShieldStacks: 0,
    iaiParryStacks: 0,
    weigoStacks: 0,
    dodgeStacks: 0,
    shadowPassiveUsedThisRound: false,
    bladeRecords: [],
    tenkoRecords: [],
    pendingFollowUps: [],
    marchStacks: 0,
    eagleEyeStacks: 0,
    rapidFireStacks: 0,
    timeRotationStacks: 0,
    rememberPlayedCardsThisRound: false,
    rememberedCardUids: [],
    lastVisionType: null,
    shulkPendingDoubleSpeed: false,
    shulkDoubleSpeedActive: false,
    shulkPendingFreeSwap: false,
    shulkFreeSwapActive: false,
    shulkJumpDodgeCharges: 0,
    shulkJumpDeputyCharges: 0,
    shulkPendingShield: false,
    shulkShieldCharges: 0,
    shulkPendingSlashBoost: false,
    shulkSlashBoostActive: false,
    shulkPendingStun: false,
    shulkStunCharges: 0,
    liWaterShieldCharges: 0,
    discardSpeedBoostActive: false,
    excludedNextRoundCardUids: [],
    stunSkipActions: 0,
    lastCardDamageTaken: 0,
    karmaBloodDebtBonus: 0,
    karmaEyeForEyeCharges: 0,
    karmaCurseVulnStacks: 0,
    karmaBoneArmor: 0,
    karmaBoneAtkStacks: 0,
    karmaBoneAtkPct: 0,
    karmaAttackCurseActive: false,
    karmaDescentLockPlays: 0,
    karmaDeathTriggered: false,
    manasReviveRainCooldown: 0,
    manasReviveUsed: false,
    manasForestGuideUses: 0,
    manasStreamUses: 0,
    manasStreamArmor: 0,
    lushadelaMoonBoostCount: 0,
    lushadelaPrayerActive: false,
    ailanRevivesRemaining: 0,
    ailanDeathErosionStacks: 0,
    ailanDeathPriceAtkBoostPct: 0,
    ailanPendingReviveRounds: 0,
    ailanPendingCoffinAoE: false,
    ailanPendingReincarnation: false,
    ailanNextReviveReincarnation: false,
    ailanNextReviveCoffin: false,
    ailanDaylilyPrimed: false,
    ailanNightClimateCount: 0,
    celesaTacticsStacks: 0,
    celesaBonusActionUsedThisTurn: false,
    celesaRetreatDrCharges: 0,
    ineOpeningStacks: 0,
    ineIntoArrayStacks: 0,
    ineMeteorRounds: 0,
    ineFreeDiscardUsedThisAction: false,
    nextPlayFumble: false,
    luoDelusionCharges: 0,
    luoFreeSwapPending: false,
    luoFreeSwapActive: false,
    luoDoubleGuessNext: false,
    luoNextDmgHalvedStacks: 0,
    luoDmgHalvedTimers: [],
    luoFreeDiscardUsedThisAction: false,
    luoEliminateWrongNext: false,
    luoEliminatedGuessByCardUid: {},
    nitonaNextTombDoubleDuration: false,
    nitonaSunBlessingActive: false,
    nitonaTombAppliedThisRound: false,
    vaAnastasiaGuardCharges: 0,
    vaAnastasiaGuardRounds: 0,
    vaOrderEnergy: 0,
    vaChaosEnergy: 0,
    vaChaosAtkBuffs: [],
    twinInactiveHand: undefined,
    twinInactiveDeck: undefined,
    adventureEnemyAtkBonus: 0,
    authorMood: undefined,
    capacitorSlots: [],
    daioshukeExtraPlayNext: false,
    daioshukeBonusActionActiveThisTurn: false,
    daioshukeSignalFloodRounds: 0,
    daioshukeFloodBonusUsedThisTurn: false,
    daioshukeFreeSwapPending: false,
    daioshukeFreeSwapActive: false,
    bleedStacks: 0,
    poisonStacks: 0,
    pendingSpeedBuffs: [],
    timedModifiers: [],
    hand: [],
    deck: [],
    stats: {
      cardsPlayed: 0,
      totalDamageDealt: 0,
      totalDamageBlocked: 0,
      parriesTriggered: 0,
      totalDamageTaken: 0,
      reflectDamageDealt: 0,
    },
  };
}

export function getNegativeFighter(
  state: BattleState,
  id: CombatantId
): PlayerState | undefined {
  if (id.startsWith('summon_')) {
    return state.negativeSummons?.[id];
  }
  return state.negativeFighters?.[id as FighterId];
}

function setNegativeFighter(state: BattleState, id: CombatantId, mirror: PlayerState) {
  if (id.startsWith('summon_')) {
    state.negativeSummons = {
      ...(state.negativeSummons ?? {}),
      [id]: mirror,
    };
  } else if (state.negativeFighters) {
    state.negativeFighters = {
      ...state.negativeFighters,
      [id as FighterId]: mirror,
    };
  }
}

export function isNegativeCombatantSelectable(mirror?: PlayerState | null): boolean {
  return Boolean(mirror && !mirror.benched && mirror.hp > 0 && !mirror.imprisonedByAilanId);
}

export function getTargetableNegativeEnemyCombatants(
  state: BattleState,
  enemySide: PlayerSide
): PlayerState[] {
  if (!state.negativeFighters) return [];
  const mainTargets = getTeamFighterIds(enemySide, state.format)
    .map((id) => state.negativeFighters?.[id])
    .filter((f): f is PlayerState => isNegativeCombatantSelectable(f));
  const summonTargets = Object.values(state.negativeSummons ?? {}).filter(
    (s) => s.side === enemySide && s.hp > 0
  );
  return [...mainTargets, ...summonTargets];
}

export function getDefaultNegativeTargetId(
  state: BattleState,
  side: PlayerSide,
  preferredId?: CombatantId
): CombatantId {
  const enemySide = getEnemySide(side);
  const selectable = getTargetableNegativeEnemyCombatants(state, enemySide);
  if (preferredId && selectable.some((c) => c.id === preferredId)) {
    return preferredId;
  }
  if (state.format === '2v2') {
    const vg = selectable.find((f) => !f.isSummon && f.slot === 0);
    if (vg) return vg.id;
  }
  if (selectable.length > 0) return selectable[0].id;
  const enemyIds = getTeamFighterIds(enemySide, state.format);
  return enemyIds[0];
}

export function isNegativeBattlefieldInteractionRound(round: number): boolean {
  return round >= 2;
}

export function refreshNegativeBattlefieldMirrors(
  state: BattleState,
  options?: { preserveExistingHp?: boolean; preserveHpForIds?: Set<CombatantId> }
) {
  if (!hasLivingAnastasiaOnField(state)) {
    state.negativeFighters = undefined;
    state.negativeSummons = undefined;
    state.selectedNegativeTargetByTeam = undefined;
    return;
  }

  const preserveHp = Boolean(options?.preserveExistingHp);
  const preserveIds = options?.preserveHpForIds;
  const prevNegFighters = state.negativeFighters;
  const prevNegSummons = state.negativeSummons ?? {};

  const buildPreservedMirror = (main: PlayerState, prev?: PlayerState): PlayerState => {
    const fresh = buildNegativeMirrorCombatant(main);
    const shouldPreserve = Boolean(prev) && (preserveHp || Boolean(preserveIds?.has(main.id)));
    if (!shouldPreserve || !prev) return fresh;
    return {
      ...fresh,
      hp: preserveHp ? prev.hp : Math.min(prev.hp, fresh.hp),
      vivianHp: preserveHp ? prev.vivianHp : fresh.vivianHp,
      anastasiaHp: preserveHp ? prev.anastasiaHp : fresh.anastasiaHp,
    };
  };

  state.negativeFighters = {
    left_0: buildPreservedMirror(state.fighters.left_0, prevNegFighters?.left_0),
    left_1: buildPreservedMirror(state.fighters.left_1, prevNegFighters?.left_1),
    right_0: buildPreservedMirror(state.fighters.right_0, prevNegFighters?.right_0),
    right_1: buildPreservedMirror(state.fighters.right_1, prevNegFighters?.right_1),
  };
  const nextNegSummons: Record<string, PlayerState> = {};
  for (const [sid, s] of Object.entries(state.summons ?? {})) {
    if (isFighterAlive(s)) {
      nextNegSummons[sid] = buildPreservedMirror(s, prevNegSummons[sid]);
    }
  }
  state.negativeSummons = nextNegSummons;
  state.selectedNegativeTargetByTeam = {
    left: getDefaultNegativeTargetId(state, 'left', state.selectedNegativeTargetByTeam?.left),
    right: getDefaultNegativeTargetId(state, 'right', state.selectedNegativeTargetByTeam?.right),
  };
}

function syncSelectedTargets(state: BattleState) {
  ensureLivingVanguard(state, 'left');
  ensureLivingVanguard(state, 'right');
  state.selectedTargetByTeam = {
    left: getDefaultTargetId(state, 'left', state.selectedTargetByTeam.left),
    right: getDefaultTargetId(state, 'right', state.selectedTargetByTeam.right),
  };
  state.selectedAllyTargetByTeam = {
    left: getDefaultAllyTargetId(state, 'left', state.selectedAllyTargetByTeam.left, 'left_0'),
    right: getDefaultAllyTargetId(state, 'right', state.selectedAllyTargetByTeam.right, 'right_0'),
  };
  if (!hasLivingAnastasiaOnField(state)) {
    state.negativeFighters = undefined;
    state.negativeSummons = undefined;
    state.selectedNegativeTargetByTeam = undefined;
  } else if (state.negativeFighters) {
    state.selectedNegativeTargetByTeam = {
      left: getDefaultNegativeTargetId(state, 'left', state.selectedNegativeTargetByTeam?.left),
      right: getDefaultNegativeTargetId(state, 'right', state.selectedNegativeTargetByTeam?.right),
    };
  }
}

export function getWetStacks(player: PlayerState): number {
  return player.timedModifiers
    .filter((m) => m.type === 'wet')
    .reduce((sum, m) => sum + m.amount, 0);
}

export function getWetFailChance(player: PlayerState): number {
  if (player.charId === 'li') return 0;
  const stacks = getWetStacks(player);
  if (stacks <= 0) return 0;
  // Max fail chance capped at 6/10 (60%)
  return Math.min(0.6, stacks * 0.06);
}

function rollNightMoonOverlay(profile?: AdventureClimateProfile): ClimateMoonState {
  const r = Math.random();
  if (profile?.doubleFullMoon && !profile?.doubleMoonlessNight) {
    if (r < 2 / 3) return 'full_moon';
    if (r < 5 / 6) return 'moonless_night';
    return 'none';
  }
  if (profile?.doubleMoonlessNight && !profile?.doubleFullMoon) {
    if (r < 2 / 3) return 'moonless_night';
    if (r < 5 / 6) return 'full_moon';
    return 'none';
  }
  if (r < 1 / 3) return 'full_moon';
  if (r < 2 / 3) return 'moonless_night';
  return 'none';
}

function rollInitialClimate(profile?: AdventureClimateProfile): {
  climate: SceneClimateState;
  newlyAppearedSpecials: string[];
} {
  const isDay = profile?.disallowDay
    ? false
    : profile?.disallowNight
      ? true
      : Math.random() < 0.5;
  const dayPhase: ClimateDayPhase = isDay ? 'day' : 'night';
  const moon: ClimateMoonState = isDay ? 'none' : rollNightMoonOverlay(profile);
  const rain: ClimateRainState =
    profile?.startWithStorm && !profile?.disallowRain ? 'storm' : 'none';
  const isChaos = Boolean(profile?.forceChaosFromRound1);
  const baseClimate: SceneClimateState = {
    dayPhase,
    rain,
    moon,
    isChaos,
    phaseRoundsRemaining: isChaos ? 1 : 2,
    transitionSeq: 1,
    lastTransitionSummary: '',
  };
  baseClimate.lastTransitionSummary = `${isChaos ? '晝夜紊亂 · ' : ''}初始場景氣候：${getClimateHeadline(baseClimate)}`;
  const newlyAppearedSpecials: string[] = [];
  if (moon === 'full_moon') newlyAppearedSpecials.push('滿月');
  if (moon === 'moonless_night') newlyAppearedSpecials.push('無月暗夜');
  if (rain === 'storm') newlyAppearedSpecials.push('暴風雨');
  return { climate: baseClimate, newlyAppearedSpecials };
}

interface ClimateAdvanceResult {
  nextClimate: SceneClimateState;
  dayNightAlternated: boolean;
  moonlessEnded: boolean;
  newlyAppearedSpecials: string[];
  changed: boolean;
}

function advanceClimateForRound(
  prev: SceneClimateState,
  nextRound: number,
  profile?: AdventureClimateProfile
): ClimateAdvanceResult {
  if (nextRound > 30) {
    const nextClimate: SceneClimateState = {
      dayPhase: 'night',
      rain: 'none',
      moon: 'none',
      isChaos: true,
      meteorShower: true,
      phaseRoundsRemaining: 999,
      fullMoonLockedUntilNightEnds: false,
      transitionSeq: prev.meteorShower ? prev.transitionSeq : prev.transitionSeq + 1,
      lastTransitionSummary: '',
    };
    nextClimate.lastTransitionSummary = getClimateHeadline(nextClimate);
    return {
      nextClimate,
      dayNightAlternated: false,
      moonlessEnded: prev.moon === 'moonless_night',
      newlyAppearedSpecials: prev.meteorShower ? [] : ['流星雨'],
      changed: !prev.meteorShower,
    };
  }

  const isChaos = Boolean(profile?.forceChaosFromRound1) || nextRound >= 15;
  const remainingAfterDecrement = prev.phaseRoundsRemaining - 1;

  // Determine whether we enter a fresh day/night phase this round:
  // - Standard: when remaining <= 0
  // - Entering Chaos on Round 15: if previous phase was normal day/night (not extended blazing_sun/eternal_night),
  //   begin 50/50 chaos rolling immediately; if blazing_sun/eternal_night extension is still active, preserve its extension.
  const isExtendedPhase = prev.dayPhase === 'blazing_sun' || prev.dayPhase === 'eternal_night';
  const shouldRollNewPhase =
    remainingAfterDecrement <= 0 || (isChaos && !prev.isChaos && !isExtendedPhase);

  // Rain / Storm is rolled first every round starting from Round 3 (higher priority than Blazing Sun)
  let rain: ClimateRainState = 'none';
  if (!profile?.disallowRain && nextRound >= 3) {
    const rainChance = profile?.doubleRain ? 0.5 : 0.25;
    if (Math.random() < rainChance) {
      rain = profile?.forceStormWhenRaining
        ? 'storm'
        : Math.random() < 1 / 3
          ? 'storm'
          : 'rain';
    }
  }

  let dayPhase: ClimateDayPhase = prev.dayPhase;
  let moon: ClimateMoonState = prev.moon;
  let phaseRoundsRemaining = Math.max(1, remainingAfterDecrement);
  let fullMoonLockedUntilNightEnds = Boolean(prev.fullMoonLockedUntilNightEnds);
  let enteredNewPhase = false;

  if (shouldRollNewPhase) {
    enteredNewPhase = true;
    fullMoonLockedUntilNightEnds = false;
    const prevWasDay = isDayClimate(prev);
    const nextIsDay = profile?.disallowDay
      ? false
      : profile?.disallowNight
        ? true
        : isChaos
          ? Math.random() < 0.5
          : !prevWasDay;
    const baseDuration = isChaos ? 1 : 2;

    if (nextIsDay) {
      // Blazing Sun and Rain never coexist; Rain has higher priority
      const blazingChance = profile?.doubleBlazingSun ? 0.4 : 0.2;
      const upgradeBlazing = rain === 'none' && nextRound >= 7 && Math.random() < blazingChance;
      dayPhase = upgradeBlazing ? 'blazing_sun' : 'day';
      phaseRoundsRemaining = baseDuration + (upgradeBlazing ? 1 : 0);
      moon = 'none';
    } else {
      const eternalChance = profile?.doubleEternalNight ? 0.4 : 0.2;
      const upgradeEternal = nextRound >= 7 && Math.random() < eternalChance;
      dayPhase = upgradeEternal ? 'eternal_night' : 'night';
      phaseRoundsRemaining = baseDuration + (upgradeEternal ? 1 : 0);
      moon = rollNightMoonOverlay(profile);
    }
  } else {
    // If Rain occurs during an ongoing Blazing Sun phase, Rain overrides Blazing Sun back to normal Day
    if (rain !== 'none' && dayPhase === 'blazing_sun') {
      dayPhase = 'day';
    }
    if (
      fullMoonLockedUntilNightEnds &&
      (dayPhase === 'night' || dayPhase === 'eternal_night')
    ) {
      moon = 'full_moon';
    } else if (dayPhase === 'day' || dayPhase === 'blazing_sun') {
      fullMoonLockedUntilNightEnds = false;
      moon = 'none';
    }
  }

  const dayNightAlternated = isDayClimate(prev) !== (dayPhase === 'day' || dayPhase === 'blazing_sun');
  const moonlessEnded = prev.moon === 'moonless_night' && moon !== 'moonless_night';

  const newlyAppearedSpecials: string[] = [];
  if (enteredNewPhase && dayPhase === 'blazing_sun') newlyAppearedSpecials.push('烈陽');
  if (enteredNewPhase && dayPhase === 'eternal_night') newlyAppearedSpecials.push('永夜');
  if (enteredNewPhase && moon === 'full_moon') newlyAppearedSpecials.push('滿月');
  if (enteredNewPhase && moon === 'moonless_night') newlyAppearedSpecials.push('無月暗夜');
  if (rain === 'storm') newlyAppearedSpecials.push('暴風雨');

  const changed =
    prev.dayPhase !== dayPhase ||
    prev.moon !== moon ||
    prev.rain !== rain ||
    prev.isChaos !== isChaos;

  const nextClimate: SceneClimateState = {
    dayPhase,
    rain,
    moon,
    isChaos,
    phaseRoundsRemaining,
    fullMoonLockedUntilNightEnds,
    transitionSeq: changed ? prev.transitionSeq + 1 : prev.transitionSeq,
    lastTransitionSummary: '',
  };

  const parts: string[] = [];
  if (isChaos && !prev.isChaos) {
    parts.push('晝夜紊亂開啟');
  }
  parts.push(getClimateHeadline(nextClimate));
  nextClimate.lastTransitionSummary = parts.join(' · ');

  return {
    nextClimate,
    dayNightAlternated,
    moonlessEnded,
    newlyAppearedSpecials,
    changed,
  };
}

export function recalculateStats(
  player: PlayerState,
  climate?: SceneClimateState
): PlayerState {
  const speedBuff = player.timedModifiers
    .filter((m) => m.type === 'speed_buff')
    .reduce((sum, m) => sum + m.amount, 0);

  const speedDebuff = player.timedModifiers
    .filter((m) => m.type === 'speed_debuff')
    .reduce((sum, m) => sum + m.amount, 0);

  const bonusArmor = player.timedModifiers
    .filter((m) => m.type === 'armor')
    .reduce((sum, m) => sum + m.amount, 0);

  const atkPctBuff = player.timedModifiers
    .filter((m) => m.type === 'atk_pct_buff')
    .reduce((sum, m) => sum + m.amount, 0);

  const vaChaosPlayAtkBuff =
    player.charId === 'vivian_anastasia' &&
    !player.isSummon &&
    player.twinMode === 'anastasia'
      ? (player.vaChaosAtkBuffs ?? []).reduce(
          (sum, b) => sum + (b.remainingPlays > 0 ? b.amount : 0),
          0
        )
      : 0;

  const flatAtkBuff =
    player.timedModifiers
      .filter((m) => m.type === 'atk_buff')
      .reduce((sum, m) => sum + m.amount, 0) + vaChaosPlayAtkBuff;

  // Climate modifiers on base armor, ATK %, flat ATK, flat speed, and speed multipliers
  let climateAtkPct = 0;
  let climateFlatAtk = 0;
  let climateFlatSpeed = 0;
  let climateSpeedMult = 1;

  if (climate) {
    switch (player.charId) {
      case 'idiyas':
        if (isBlazingSun(climate)) {
          climateAtkPct += 14;
          climateSpeedMult *= 1.3;
        } else if (isDayClimate(climate)) {
          climateAtkPct += 7;
          climateSpeedMult *= 1.15;
        }
        break;
      case 'calaway':
        if (isDayClimate(climate)) {
          climateAtkPct += 12;
        }
        break;
      case 'sotetsu':
        if (isFullMoon(climate)) {
          climateAtkPct += 20;
        }
        if (isBlazingSun(climate)) {
          climateSpeedMult *= 0.8;
        }
        break;
      case 'endarat':
        if (isBlazingSun(climate)) {
          climateAtkPct -= 11;
        } else if (isDayClimate(climate)) {
          climateAtkPct -= 7;
        }
        if (isNightClimate(climate)) {
          climateFlatSpeed += 4;
        }
        break;
      case 'li':
        if (isStormClimate(climate)) {
          climateAtkPct += 30;
        } else if (isRainClimate(climate)) {
          climateAtkPct += 15;
        }
        break;
      case 'manas':
        if (isStormClimate(climate)) {
          climateFlatSpeed += 7;
        }
        break;
      case 'ine':
        if (isNightClimate(climate)) {
          climateFlatSpeed += 2;
          climateFlatAtk -= 5;
        }
        break;
      case 'vivian_anastasia':
        if (!player.isSummon && !climate.isChaos && isDayClimate(climate) && player.twinMode !== 'anastasia') {
          climateFlatAtk += 15;
        }
        break;
      default:
        break;
    }
  }

  const rawCharBaseArmor =
    player.baseArmorClearedThisRound || player.isSummon
      ? 0
      : CHARACTERS[player.charId].baseArmor;
  const charBaseArmor =
    rawCharBaseArmor > 0 && player.charId === 'sotetsu' && isRainClimate(climate)
      ? Math.round((rawCharBaseArmor * 9) / 8)
      : rawCharBaseArmor;

  const isLiInnate = player.charId === 'li' && !player.isSummon && !player.isNegativeMirror;
  const poisonAtkPenalty = isLiInnate ? 0 : player.poisonStacks * 2;
  const timeSpeedBonus = player.charId === 'yuyuchen' ? Math.min(8, player.timeRotationStacks) : 0;
  const ailanErosionSpeedBonus =
    player.charId === 'ailan' ? Math.min(5, player.ailanDeathErosionStacks ?? 0) : 0;
  const discardSpeedBonus = player.discardSpeedBoostActive ? 2 : 0;
  const celesaTacticsAtkPct =
    player.charId === 'celesa' && !player.isSummon ? (player.celesaTacticsStacks ?? 0) * 4 : 0;
  const signalFloodActive = (player.daioshukeSignalFloodRounds ?? 0) > 0 && !player.isSummon;
  const signalFloodSpeed = signalFloodActive ? 4 : 0;
  const signalFloodArmor = signalFloodActive ? 30 : 0;
  const hasDoubleAtk =
    !player.isSummon &&
    (signalFloodActive || player.timedModifiers.some((m) => m.type === 'daioshuke_double_atk'));

  const baseCalculatedSpeed =
    player.baseSpeed +
    speedBuff +
    timeSpeedBonus +
    ailanErosionSpeedBonus +
    climateFlatSpeed +
    discardSpeedBonus +
    signalFloodSpeed -
    speedDebuff;
  const speedMultiplier = (player.shulkDoubleSpeedActive ? 2 : 1) * climateSpeedMult;
  // Preserve fractional speed increments (e.g. Shulk Future Vision / Li Wave Stride +1.5 speed)
  // Karma is an immobile cursed statue fixed at -999 speed
  const speed =
    player.charId === 'karma'
      ? -999
      : Math.max(1, Math.round(baseCalculatedSpeed * speedMultiplier * 100) / 100);
  const karmaBoneAtkPct =
    (player.karmaBoneAtkPct ?? 0) > 0
      ? player.karmaBoneAtkPct
      : (player.karmaBoneAtkStacks ?? 0) * 9;
  const totalAtkPct = atkPctBuff + climateAtkPct + karmaBoneAtkPct + celesaTacticsAtkPct;
  const effectiveBaseAtk =
    player.charId === 'vivian_anastasia' && !player.isSummon
      ? player.twinMode === 'anastasia'
        ? 55
        : 45
      : player.baseAtk;
  const baseCalculatedAtk =
    effectiveBaseAtk <= 0
      ? 0
      : Math.max(
          1,
          Math.round(
            effectiveBaseAtk * (1 + totalAtkPct / 100) +
              climateFlatAtk +
              flatAtkBuff -
              poisonAtkPenalty
          )
        );
  let atk = baseCalculatedAtk <= 0 ? 0 : baseCalculatedAtk * (hasDoubleAtk ? 2 : 1);
  if (player.charId === 'vivian_anastasia' && !player.isSummon && climate?.isChaos) {
    atk = (player.twinMode === 'anastasia' ? 45 : 65) + flatAtkBuff;
  }
  if ((player.adventureEnemyAtkBonus ?? 0) > 0 && !player.isSummon) {
    atk = Math.max(0, atk + (player.adventureEnemyAtkBonus ?? 0));
  }
  const armor = Math.max(
    0,
    Math.round(
      charBaseArmor +
        bonusArmor +
        signalFloodArmor +
        (player.karmaBoneArmor ?? 0) +
        (player.manasStreamArmor ?? 0)
    )
  );
  const syncedHp =
    player.charId === 'vivian_anastasia' &&
    !player.isSummon &&
    !player.benched &&
    player.vivianHp !== undefined &&
    player.anastasiaHp !== undefined
      ? Math.max(0, Math.min(player.maxHp, player.vivianHp + player.anastasiaHp))
      : player.hp;

  return {
    ...player,
    baseAtk: effectiveBaseAtk,
    hp: syncedHp,
    speed,
    atk,
    armor,
    bleedStacks: isLiInnate ? 0 : player.bleedStacks,
    poisonStacks: isLiInnate ? 0 : player.poisonStacks,
  };
}

export function getTurnActionCount(actorSpeed: number, opponentSpeed: number): number {
  if (opponentSpeed <= 0) return 1;
  const ratio = actorSpeed / opponentSpeed;
  if (ratio >= 3) return 4;
  if (ratio >= 2) return 3;
  if (ratio >= 1.5) return 2;
  return 1;
}

export function getSpeedRatioLabel(actorSpeed: number, opponentSpeed: number): string | null {
  if (opponentSpeed <= 0) return null;
  const ratio = actorSpeed / opponentSpeed;
  if (ratio >= 3) return `${ratio.toFixed(2)}× 速度優勢 (連出 4 張)`;
  if (ratio >= 2) return `${ratio.toFixed(2)}× 速度優勢 (連出 3 張)`;
  if (ratio >= 1.5) return `${ratio.toFixed(2)}× 速度優勢 (連出 2 張)`;
  return null;
}

/**
 * Resolves the opponent used for speed-ratio turn action count.
 * When targeting Karma (fixed -999 speed), falls back to the next acting living enemy
 * in turnQueue order (or fastest living non-Karma enemy); returns null if only Karma remains.
 */
export function getEffectiveSpeedOpponent(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId
): PlayerState | null {
  const actor = getFighter(state, actorId);
  const target = getFighter(state, targetId);
  if (!actor || !target) return null;
  if (target.charId !== 'karma' && target.speed > 0) {
    return target;
  }

  const enemySide = getEnemySide(actor.side);
  const queue = state.turnQueue;
  if (queue.length > 0) {
    const actorIdx = queue.indexOf(actorId);
    const startIdx = actorIdx >= 0 ? actorIdx + 1 : 0;
    for (let offset = 0; offset < queue.length; offset++) {
      const fid = queue[(startIdx + offset) % queue.length];
      const f = getFighter(state, fid);
      if (f && f.side === enemySide && isFighterTargetable(f) && f.charId !== 'karma' && f.speed > 0) {
        return f;
      }
    }
  }

  const livingNonKarma = getTargetableEnemyCombatants(state, enemySide)
    .filter((f) => f.charId !== 'karma' && f.speed > 0)
    .sort((a, b) => b.speed - a.speed);
  return livingNonKarma[0] ?? null;
}

export function getEffectiveTurnActionCount(
  state: BattleState,
  actorId: CombatantId,
  targetId: CombatantId
): number {
  const actor = getFighter(state, actorId);
  const refOpp = getEffectiveSpeedOpponent(state, actorId, targetId);
  const baseActions = !actor || !refOpp ? 1 : getTurnActionCount(actor.speed, refOpp.speed);
  const celesaExtra =
    actor && actor.charId === 'celesa' && !actor.isSummon && actor.celesaTacticsStacks >= 8
      ? 1
      : 0;
  const daioshukeExtra =
    actor &&
    !actor.isSummon &&
    (actor.daioshukeBonusActionActiveThisTurn || (actor.daioshukeSignalFloodRounds ?? 0) > 0)
      ? 1
      : 0;
  return baseActions + celesaExtra + daioshukeExtra;
}

export function getMaxHandSize(charId: CharacterId, isSummon = false): number {
  if (isSummon) return 4;
  return charId === 'lushadela' ? 5 : 4;
}

function createPlayerState(
  id: FighterId,
  slot: 0 | 1,
  side: PlayerSide,
  charId: CharacterId,
  hasSameCharAlly: boolean,
  benched = false,
  climate?: SceneClimateState,
  difficulty: GameDifficulty = 'normal',
  statBonuses?: { enemyBaseSpeedBonus?: number; enemyAtkBonus?: number }
): PlayerState {
  const def = CHARACTERS[charId];
  const deck = benched ? [] : buildDeck(charId, difficulty);
  const hand = benched ? [] : deck.splice(0, getMaxHandSize(charId));
  const isTwin = charId === 'vivian_anastasia' && !benched;
  const anastasiaDeck = isTwin
    ? buildDeckFromSpecs(getEffectiveAnastasiaChaosDeck(difficulty))
    : undefined;
  const anastasiaHand = isTwin && anastasiaDeck ? anastasiaDeck.splice(0, 4) : undefined;
  const initialStance = benched
    ? undefined
    : charId === 'akatsuki'
      ? 'shinai'
      : charId === 'endarat'
        ? 'knight'
        : undefined;
  const displayName = hasSameCharAlly ? `${def.name}·${slot === 0 ? '甲' : '乙'}` : def.name;
  const enemyBaseSpeedBonus = side === 'right' ? (statBonuses?.enemyBaseSpeedBonus ?? 0) : 0;
  const enemyAtkBonus = side === 'right' ? (statBonuses?.enemyAtkBonus ?? 0) : 0;
  const boostedBaseSpeed = def.baseSpeed + enemyBaseSpeedBonus;

  return recalculateStats({
    id,
    slot,
    side,
    charId,
    benched,
    stance: initialStance,
    twinMode: isTwin ? 'vivian' : undefined,
    vivianHp: isTwin ? 450 : undefined,
    anastasiaHp: isTwin ? 450 : undefined,
    vaAnastasiaGuardCharges: 0,
    vaAnastasiaGuardRounds: 0,
    vaOrderEnergy: isTwin ? 0 : undefined,
    vaChaosEnergy: isTwin ? 0 : undefined,
    vaChaosAtkBuffs: [],
    twinInactiveHand: anastasiaHand,
    twinInactiveDeck: anastasiaDeck,
    twinInactiveRound: isTwin ? 1 : undefined,
    adventureEnemyAtkBonus: enemyAtkBonus,
    authorMood: charId === 'author' && !benched ? 0 : undefined,
    name: displayName,
    title: def.title,
    portraitUrl: def.portraitUrl,
    accentColor: def.accentColor,
    hp: benched ? 0 : def.maxHp,
    maxHp: def.maxHp,
    atk: def.baseAtk + enemyAtkBonus,
    baseAtk: def.baseAtk,
    speed: boostedBaseSpeed,
    baseSpeed: boostedBaseSpeed,
    pendingSpeedBuffs: [],
    armor: benched ? 0 : def.baseArmor,
    baseArmorClearedThisRound: false,
    sotetsuArmorLostRemainder: 0,
    sotetsuHealRecorded: 0,
    halfDamageShieldStacks: 0,
    iaiParryStacks: 0,
    weigoStacks: 0,
    dodgeStacks: 0,
    shadowPassiveUsedThisRound: false,
    bladeRecords: [],
    tenkoRecords: [],
    pendingFollowUps: [],
    marchStacks: 0,
    eagleEyeStacks: 0,
    rapidFireStacks: 0,
    timeRotationStacks: 0,
    rememberPlayedCardsThisRound: false,
    rememberedCardUids: [],
    lastVisionType: null,
    shulkPendingDoubleSpeed: false,
    shulkDoubleSpeedActive: false,
    shulkPendingFreeSwap: false,
    shulkFreeSwapActive: false,
    shulkJumpDodgeCharges: 0,
    shulkJumpDeputyCharges: 0,
    shulkPendingShield: false,
    shulkShieldCharges: 0,
    shulkPendingSlashBoost: false,
    shulkSlashBoostActive: false,
    shulkPendingStun: false,
    shulkStunCharges: 0,
    liWaterShieldCharges: 0,
    discardSpeedBoostActive: false,
    excludedNextRoundCardUids: [],
    stunSkipActions: 0,
    lastCardDamageTaken: 0,
    karmaBloodDebtBonus: 0,
    karmaEyeForEyeCharges: 0,
    karmaCurseVulnStacks: 0,
    karmaBoneArmor: 0,
    karmaBoneAtkStacks: 0,
    karmaBoneAtkPct: 0,
    karmaAttackCurseActive: false,
    karmaDescentLockPlays: 0,
    karmaDeathTriggered: false,
    manasReviveRainCooldown: 0,
    manasReviveUsed: false,
    manasForestGuideUses: 0,
    manasStreamUses: 0,
    manasStreamArmor: 0,
    lushadelaMoonBoostCount: 0,
    lushadelaPrayerActive: false,
    ailanRevivesRemaining: charId === 'ailan' && !benched ? 5 : 0,
    ailanDeathErosionStacks: 0,
    ailanDeathPriceAtkBoostPct: 0,
    ailanPendingReviveRounds: 0,
    ailanPendingCoffinAoE: false,
    ailanPendingReincarnation: false,
    ailanNextReviveReincarnation: false,
    ailanNextReviveCoffin: false,
    ailanDaylilyPrimed: false,
    ailanNightClimateCount: 0,
    imprisonedByAilanId: null,
    celesaTacticsStacks: charId === 'celesa' && !benched ? 3 : 0,
    celesaBonusActionUsedThisTurn: false,
    celesaRetreatDrCharges: 0,
    ineOpeningStacks: 0,
    ineIntoArrayStacks: 0,
    ineMeteorRounds: 0,
    ineFreeDiscardUsedThisAction: false,
    nextPlayFumble: false,
    luoDelusionCharges: 0,
    luoFreeSwapPending: false,
    luoFreeSwapActive: false,
    luoDoubleGuessNext: false,
    luoNextDmgHalvedStacks: 0,
    luoDmgHalvedTimers: [],
    luoFreeDiscardUsedThisAction: false,
    luoEliminateWrongNext: false,
    luoEliminatedGuessByCardUid: {},
    nitonaNextTombDoubleDuration: false,
    nitonaSunBlessingActive: false,
    nitonaTombAppliedThisRound: false,
    capacitorSlots: [],
    daioshukeExtraPlayNext: false,
    daioshukeBonusActionActiveThisTurn: false,
    daioshukeSignalFloodRounds: 0,
    daioshukeFloodBonusUsedThisTurn: false,
    daioshukeFreeSwapPending: false,
    daioshukeFreeSwapActive: false,
    bleedStacks: 0,
    poisonStacks: 0,
    timedModifiers: [],
    hand,
    deck,
    stats: {
      cardsPlayed: 0,
      totalDamageDealt: 0,
      totalDamageBlocked: 0,
      parriesTriggered: 0,
      totalDamageTaken: 0,
      reflectDamageDealt: 0,
    },
  }, climate);
}

function addLog(
  logs: CombatLogEntry[],
  round: number,
  type: CombatLogEntry['type'],
  message: string,
  actorSide?: PlayerSide,
  actorId?: CombatantId
) {
  logs.unshift({
    id: nextUid('log'),
    round,
    actorSide,
    actorId,
    type,
    message,
  });
  if (logs.length > 250) {
    logs.length = 250;
  }
}

function buildSpeedTurnQueue(
  fighters: Record<FighterId, PlayerState>,
  format: BattleFormat = '2v2',
  summons: Record<string, PlayerState> = {}
): CombatantId[] {
  const livingFighters = getAllFighterIds(format)
    .map((id) => fighters[id])
    .filter((f) => isFighterTargetable(f) && f.charId !== 'karma');
  const activeSummons = Object.values(summons).filter(
    (s) => isFighterAlive(s) && !s.summonPendingActivation
  );
  return [...livingFighters, ...activeSummons]
    .map((combatant) => ({
      id: combatant.id,
      speed: combatant.speed,
      handCount: combatant.hand.length,
      tie: Math.random(),
    }))
    .sort((a, b) => {
      if (b.speed !== a.speed) return b.speed - a.speed;
      if (b.handCount !== a.handCount) return b.handCount - a.handCount;
      return a.tie - b.tie;
    })
    .map((item) => item.id);
}

export function createInitialBattleState(
  leftCharIds: [CharacterId, CharacterId],
  rightCharIds: [CharacterId, CharacterId],
  format: BattleFormat = '2v2',
  options?: {
    climateProfile?: AdventureClimateProfile;
    turnTimerEnabled?: boolean;
    difficulty?: GameDifficulty;
    enemyBaseSpeedBonus?: number;
    enemyAtkBonus?: number;
  }
): BattleState {
  const difficulty = normalizeDifficulty(options?.difficulty);
  const is2v2 = format === '2v2';
  const leftDup = is2v2 && leftCharIds[0] === leftCharIds[1];
  const rightDup = is2v2 && rightCharIds[0] === rightCharIds[1];

  const { climate: initialClimate } = rollInitialClimate(options?.climateProfile);
  const enemyBonuses = {
    enemyBaseSpeedBonus: options?.enemyBaseSpeedBonus ?? 0,
    enemyAtkBonus: options?.enemyAtkBonus ?? 0,
  };

  const fighters: Record<FighterId, PlayerState> = {
    left_0: createPlayerState(
      'left_0',
      0,
      'left',
      leftCharIds[0],
      leftDup,
      false,
      initialClimate,
      difficulty
    ),
    left_1: createPlayerState(
      'left_1',
      1,
      'left',
      leftCharIds[1],
      leftDup,
      !is2v2,
      initialClimate,
      difficulty
    ),
    right_0: createPlayerState(
      'right_0',
      0,
      'right',
      rightCharIds[0],
      rightDup,
      false,
      initialClimate,
      difficulty,
      enemyBonuses
    ),
    right_1: createPlayerState(
      'right_1',
      1,
      'right',
      rightCharIds[1],
      rightDup,
      !is2v2,
      initialClimate,
      difficulty,
      enemyBonuses
    ),
  };

  const logs: CombatLogEntry[] = [];
  const turnQueue = buildSpeedTurnQueue(fighters, format, {});
  const allKarmaStalemate = turnQueue.length === 0;
  const firstFighterId: CombatantId = turnQueue[0] ?? 'left_0';
  const firstActor = fighters[firstFighterId as FighterId];

  const defaultLeftTarget: CombatantId = 'right_0';
  const defaultRightTarget: CombatantId = 'left_0';
  const selectedTargetByTeam: Record<PlayerSide, CombatantId> = {
    left: defaultLeftTarget,
    right: defaultRightTarget,
  };
  const selectedAllyTargetByTeam: Record<PlayerSide, FighterId> = {
    left: 'left_0',
    right: 'right_0',
  };

  addLog(
    logs,
    1,
    'system',
    allKarmaStalemate
      ? '雙方場上皆僅有無法主動行動的「業」，陷入永恆僵局，直接判定平手！'
      : `${
          format === '1v1' ? '1v1 決鬥開始！雙方劍士抽取初始手牌。' : '2v2 決鬥開始！四名劍士抽取初始手牌。'
        }${firstActor.side === 'left' ? '左方' : '右方'}「${firstActor.name}」速度最快（${firstActor.speed}），率先行動！`
  );
  addLog(
    logs,
    1,
    'system',
    `${initialClimate.isChaos ? '【晝夜紊亂】自開場啟動！' : ''}場景氣候展開：【${getClimateHeadline(initialClimate)}】！`
  );

  const initialState: BattleState = {
    format,
    difficulty,
    round: 1,
    activeFighterId: firstFighterId,
    activeSide: firstActor.side,
    turnQueue,
    actionsRemaining: 0,
    actionsTotalThisTurn: 0,
    fighters,
    summons: {},
    selectedTargetByTeam,
    selectedAllyTargetByTeam,
    climate: initialClimate,
    shulkVisionPendingQueue: [],
    shulkActiveVisions: [],
    ailanImprisonPendingQueue: [],
    moonlessPassCount: 0,
    karmaInterruptQueue: [],
    interruptedTurnContext: null,
    climateProfile: options?.climateProfile ? { ...options.climateProfile } : undefined,
    turnTimerEnabled: options?.turnTimerEnabled ?? true,
    nitonaPendingEntombTriggers: 0,
    logs,
    winner: allKarmaStalemate ? 'DRAW' : null,
    lastPlayed: null,
    turnSequence: 1,
  };

  const actionsTotal = allKarmaStalemate
    ? 0
    : getEffectiveTurnActionCount(initialState, firstFighterId, selectedTargetByTeam[firstActor.side]);
  if (firstActor.charId === 'celesa' && !firstActor.isSummon) {
    initialState.fighters[firstFighterId as FighterId] = {
      ...firstActor,
      celesaBonusActionUsedThisTurn: firstActor.celesaTacticsStacks >= 8,
    };
  }
  if (firstActor.charId === 'daioshuke' && !firstActor.isSummon) {
    initialState.fighters[firstFighterId as FighterId] = {
      ...initialState.fighters[firstFighterId as FighterId],
      daioshukeFloodBonusUsedThisTurn: (firstActor.daioshukeSignalFloodRounds ?? 0) > 0,
    };
  }
  initialState.actionsRemaining = actionsTotal;
  initialState.actionsTotalThisTurn = actionsTotal;

  const openingEffects: FloatingEffect[] = [];
  const openingSounds = { parry: false, heavy: false, slash: false };

  // Endarat「踐踏」& Lushadela「冷月長明」trigger at the start of Round 1 as well
  applyRoundStartTrample(initialState, openingEffects, openingSounds);
  applyRoundStartColdMoon(initialState, openingEffects, openingSounds);

  // In case Idiyas draws 4 White Shadow cards on Round 1 opening hand
  getAllFighterIds(format).forEach((fid) => {
    if (checkWinner(initialState)) return;
    if (unleashWhiteShadowIfFull(initialState, fid, openingEffects, openingSounds)) {
      const p = { ...getFighter(initialState, fid) };
      if (isFighterAlive(p)) {
        while (p.hand.length < 4 && p.deck.length > 0) {
          const drawn = p.deck.shift();
          if (drawn) p.hand.push(drawn);
        }
        setFighter(initialState, fid, recalculateStats(p, initialState.climate));
      }
    }
  });

  refreshNegativeBattlefieldMirrors(initialState);
  syncSelectedTargets(initialState);
  const openingAudioEvents: CombatAudioEvent[] = [makeAudioEvent('battle_start')];
  const openingWinner = checkWinner(initialState);
  if (openingWinner) {
    initialState.winner = openingWinner;
    openingAudioEvents.push(makeAudioEvent('ko'));
    if (openingWinner === 'left' || openingWinner === 'right') {
      openingAudioEvents.push(makeAudioEvent('victory'));
    }
  } else {
    queueShulkVisions(initialState);
  }
  initialState.openingAudioEvents = openingAudioEvents;

  return initialState;
}

export function selectTeamTarget(
  currentState: BattleState,
  teamSide: PlayerSide,
  targetId: CombatantId,
  battlefield: 'main' | 'negative' = 'main'
): BattleState {
  if (currentState.winner) return currentState;
  const enemySide = getEnemySide(teamSide);
  const activeActor = getFighter(currentState, currentState.activeFighterId);
  const activeIsAnastasiaOnSide = Boolean(
    activeActor && activeActor.side === teamSide && isAnastasiaFrontMode(activeActor)
  );

  if (battlefield === 'negative') {
    if (!currentState.negativeFighters || !activeIsAnastasiaOnSide) {
      return currentState;
    }
    const negCandidate = getNegativeFighter(currentState, targetId);
    if (
      !negCandidate ||
      negCandidate.side !== enemySide ||
      !isNegativeCombatantSelectable(negCandidate)
    ) {
      return currentState;
    }
    return {
      ...currentState,
      selectedNegativeTargetByTeam: {
        left: currentState.selectedNegativeTargetByTeam?.left ?? 'right_0',
        right: currentState.selectedNegativeTargetByTeam?.right ?? 'left_0',
        [teamSide]: targetId,
      },
    };
  }

  // Anastasia may only select targets in the Negative Battlefield
  if (activeIsAnastasiaOnSide) {
    return currentState;
  }

  const candidate = getFighter(currentState, targetId);
  if (
    !candidate ||
    candidate.side !== enemySide ||
    !isCombatantSelectableAsEnemyTarget(currentState, candidate)
  ) {
    return currentState;
  }
  const nextState: BattleState = {
    ...currentState,
    selectedTargetByTeam: {
      ...currentState.selectedTargetByTeam,
      [teamSide]: targetId,
    },
  };

  // If this team's active fighter hasn't spent any actions yet this turn, refresh combo quota vs new target
  // (Never overwrite Karma's 1-card reactive interrupt quota)
  const nextActiveActor = getFighter(nextState, nextState.activeFighterId);
  if (
    nextActiveActor &&
    nextActiveActor.side === teamSide &&
    nextActiveActor.charId !== 'karma' &&
    !nextState.interruptedTurnContext &&
    nextState.actionsRemaining === nextState.actionsTotalThisTurn
  ) {
    const newQuota = getEffectiveTurnActionCount(nextState, nextActiveActor.id, targetId);
    nextState.actionsRemaining = newQuota;
    nextState.actionsTotalThisTurn = newQuota;
    if (nextActiveActor.charId === 'celesa' && !nextActiveActor.isSummon) {
      setFighter(nextState, nextActiveActor.id, {
        ...nextActiveActor,
        celesaBonusActionUsedThisTurn: nextActiveActor.celesaTacticsStacks >= 8,
      });
    }
  }

  return nextState;
}

export function selectTeamAllyTarget(
  currentState: BattleState,
  teamSide: PlayerSide,
  allyId: FighterId
): BattleState {
  if (currentState.winner) return currentState;
  const teamIds = getTeamFighterIds(teamSide, currentState.format);
  if (!teamIds.includes(allyId) || !isFighterAlive(currentState.fighters[allyId])) {
    return currentState;
  }
  return {
    ...currentState,
    selectedAllyTargetByTeam: {
      ...currentState.selectedAllyTargetByTeam,
      [teamSide]: allyId,
    },
  };
}

export function hasTeamFreeSwap(state: BattleState, side: PlayerSide): boolean {
  return getLivingTeamFighters(state, side).some(
    (f) => f.shulkFreeSwapActive || f.luoFreeSwapActive || f.daioshukeFreeSwapActive
  );
}

export function canSwapTeamPositions(state: BattleState, fighterId: FighterId): boolean {
  if (state.winner || state.format !== '2v2') return false;
  if (state.shulkVisionPendingQueue.length > 0 || state.ailanImprisonPendingQueue.length > 0) {
    return false;
  }
  if (state.interruptedTurnContext) return false;
  if (state.activeFighterId !== fighterId || state.actionsRemaining < 1) return false;
  const actor = state.fighters[fighterId];
  if (!actor || !isFighterTargetable(actor) || actor.charId === 'karma') return false;
  return getLivingTeamFighters(state, actor.side).length === 2;
}

export function swapTeamPositions(
  currentState: BattleState,
  fighterId: FighterId
): PlayCardOutcome {
  if (!canSwapTeamPositions(currentState, fighterId)) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const state = cloneBattleState(currentState);
  state.turnSequence += 1;

  const actor = getFighter(state, fighterId);
  const teamIds = getTeamFighterIds(actor.side, state.format);
  const fA = { ...getFighter(state, teamIds[0]) };
  const fB = { ...getFighter(state, teamIds[1]) };
  const nextSlotA: 0 | 1 = fA.slot === 0 ? 1 : 0;
  const nextSlotB: 0 | 1 = nextSlotA === 0 ? 1 : 0;
  fA.slot = nextSlotA;
  fB.slot = nextSlotB;
  setFighter(state, teamIds[0], fA);
  setFighter(state, teamIds[1], fB);
  if (state.negativeFighters) {
    state.negativeFighters = {
      ...state.negativeFighters,
      [teamIds[0]]: { ...state.negativeFighters[teamIds[0]], slot: nextSlotA },
      [teamIds[1]]: { ...state.negativeFighters[teamIds[1]], slot: nextSlotB },
    };
  }

  const newVanguard = fA.slot === 0 ? fA : fB;
  const newDeputy = fA.slot === 1 ? fA : fB;

  syncSelectedTargets(state);

  const effects: FloatingEffect[] = [
    {
      id: nextUid('fx'),
      fighterId: newVanguard.id,
      side: actor.side,
      text: '調為前鋒',
      tone: 'buff',
    },
    {
      id: nextUid('fx'),
      fighterId: newDeputy.id,
      side: actor.side,
      text: '退為副將',
      tone: 'buff',
    },
  ];

  const isFreeSwap = hasTeamFreeSwap(state, actor.side);
  const hasShulkFreeSwap = getLivingTeamFighters(state, actor.side).some((f) => f.shulkFreeSwapActive);
  const hasDaiFreeSwap = getLivingTeamFighters(state, actor.side).some((f) => f.daioshukeFreeSwapActive);
  const freeSwapSourceLabel = hasShulkFreeSwap
    ? '發動秘式「襲」'
    : hasDaiFreeSwap
      ? '發動「＆＊＃」'
      : '觸發「心如明鏡」';
  addLog(
    state.logs,
    state.round,
    'action',
    isFreeSwap
      ? `🔄 ${actor.name} ${freeSwapSourceLabel}免費交換陣位（不消耗出牌次數）：【${newVanguard.name}】移至前鋒、【${newDeputy.name}】退為副將！`
      : `🔄 ${actor.name} 消耗 1 次出牌機會交換陣位：【${newVanguard.name}】移至前鋒、【${newDeputy.name}】退為副將！`,
    actor.side,
    fighterId
  );

  if (!isFreeSwap) {
    const remaining = state.actionsRemaining - 1;
    if (remaining > 0) {
      state.actionsRemaining = remaining;
    } else {
      advanceTurnToNextLivingFighter(state, fighterId);
    }
  }

  const audioEvents = [makeAudioEvent('buff_speed')];

  return { nextState: state, effects, soundHint: 'buff', audioEvents };
}

export function isKagetsukiMoonlessBlocked(
  state: BattleState,
  fighterId: CombatantId
): boolean {
  const actor = getFighter(state, fighterId);
  return Boolean(
    actor &&
      !actor.isSummon &&
      isFighterTargetable(actor) &&
      actor.charId === 'kagetsuki' &&
      isMoonlessNight(state.climate)
  );
}

function isTwinDeadSisterUnusableCard(actor: PlayerState, defId: string): boolean {
  if (actor.isSummon || actor.charId !== 'vivian_anastasia') return false;
  const vivAlive = (actor.vivianHp ?? 0) > 0;
  const anaAlive = (actor.anastasiaHp ?? 0) > 0;
  if (!vivAlive || !anaAlive) {
    if (defId === 'va_chaos_truth' || defId === 'va_otherworld_blessing') return true;
  }
  if (!anaAlive && defId === 'va_chaos_transform') return true;
  if (!vivAlive && defId === 'va_order_return') return true;
  return false;
}

export function isTwinCardPlayable(
  state: BattleState,
  actor: PlayerState,
  card: CardInstance
): boolean {
  if (isCardBlockedByPyramid(card)) return false;
  if (isTwinDeadSisterUnusableCard(actor, card.defId)) return false;
  const isAnaFront = isAnastasiaFrontMode(actor);
  if (isEnemyTargetingCardDef(card.defId)) {
    const targets = isAnaFront
      ? getTargetableNegativeEnemyCombatants(state, getEnemySide(actor.side))
      : getTargetableEnemyCombatants(state, getEnemySide(actor.side));
    return targets.length > 0;
  }
  if (card.defId === 'va_otherworld_support') {
    return Boolean(
      state.negativeFighters &&
        getTeamFighterIds(actor.side, state.format).some((id) => {
          const neg = getNegativeFighter(state, id);
          return Boolean(neg && !neg.benched && !neg.isSummon && neg.hp > 0);
        })
    );
  }
  return true;
}

export function canPassTurn(state: BattleState, fighterId: CombatantId): boolean {
  if (state.winner || state.activeFighterId !== fighterId) return false;
  if (state.shulkVisionPendingQueue.length > 0 || state.ailanImprisonPendingQueue.length > 0) {
    return false;
  }
  const actor = getFighter(state, fighterId);
  if (!actor || !isFighterTargetable(actor)) return false;
  if (actor.isSummon && actor.summonPendingActivation) return false;
  if (isKagetsukiMoonlessBlocked(state, fighterId)) {
    return true;
  }
  const hasEnemyTarget = isAnastasiaFrontMode(actor)
    ? getTargetableNegativeEnemyCombatants(state, getEnemySide(actor.side)).length > 0
    : getTargetableEnemyCombatants(state, getEnemySide(actor.side)).length > 0;
  if (!hasEnemyTarget) {
    return true;
  }
  if (actor.hand.length === 0) {
    return true;
  }
  if (hasAnyPyramidSealedCard(actor)) {
    return true;
  }
  if (
    !actor.isSummon &&
    actor.charId === 'vivian_anastasia' &&
    actor.hand.every((c) => !isTwinCardPlayable(state, actor, c))
  ) {
    return true;
  }
  return (
    !actor.isSummon &&
    actor.charId === 'endarat' &&
    actor.hand.length > 0 &&
    actor.hand.every((c) => c.defId === 'end_fall')
  );
}

export function passTurn(currentState: BattleState, fighterId: CombatantId): PlayCardOutcome {
  if (!canPassTurn(currentState, fighterId)) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const state = cloneBattleState(currentState);
  const aliveBefore = captureAliveSnapshot(state);
  state.turnSequence += 1;

  const actor = getFighter(state, fighterId);
  const soundFlags = { parry: false, heavy: false, slash: false };
  const isMoonlessBlock = isKagetsukiMoonlessBlocked(state, fighterId);
  const actorIsAnastasiaFront = isAnastasiaFrontMode(actor);
  const noTargetableEnemy =
    !isMoonlessBlock &&
    (actorIsAnastasiaFront
      ? getTargetableNegativeEnemyCombatants(state, getEnemySide(actor.side)).length === 0
      : getTargetableEnemyCombatants(state, getEnemySide(actor.side)).length === 0);
  const isLuoEmptyHand =
    !isMoonlessBlock &&
    !noTargetableEnemy &&
    !actor.isSummon &&
    actor.charId === 'luoluowei' &&
    actor.hand.length === 0;
  const isPyramidSealedPass =
    !isMoonlessBlock &&
    !noTargetableEnemy &&
    !isLuoEmptyHand &&
    hasAnyPyramidSealedCard(actor);
  const isEndaratOnlyFall =
    !isMoonlessBlock &&
    !noTargetableEnemy &&
    !isLuoEmptyHand &&
    !isPyramidSealedPass &&
    !actor.isSummon &&
    actor.charId === 'endarat' &&
    actor.hand.length > 0 &&
    actor.hand.every((c) => c.defId === 'end_fall');
  const isEmptyHandPass =
    !isMoonlessBlock &&
    !noTargetableEnemy &&
    !isLuoEmptyHand &&
    !isPyramidSealedPass &&
    !isEndaratOnlyFall &&
    actor.hand.length === 0;
  const isTwinNoUsablePass =
    !isMoonlessBlock &&
    !noTargetableEnemy &&
    !isLuoEmptyHand &&
    !isPyramidSealedPass &&
    !isEndaratOnlyFall &&
    !isEmptyHandPass &&
    !actor.isSummon &&
    actor.charId === 'vivian_anastasia' &&
    actor.hand.every((c) => !isTwinCardPlayable(state, actor, c));

  const effects: FloatingEffect[] = [
    {
      id: nextUid('fx'),
      fighterId,
      side: actor.side,
      text: isMoonlessBlock
        ? '無月暗夜 · 無法出牌'
        : noTargetableEnemy
          ? actorIsAnastasiaFront
            ? '反世界無目標 · 跳過出牌'
            : '敵方禁錮中 · 跳過出牌'
          : isLuoEmptyHand
            ? '手牌為零 · 跳過回合'
            : isPyramidSealedPass
              ? '金字塔封印 · 跳過出牌'
              : isEmptyHandPass
                ? '無可用手牌 · 跳過回合'
                : isTwinNoUsablePass
                  ? '雙生無牌可出 · 跳過回合'
                  : isEndaratOnlyFall
                    ? '僅餘墮落 · 跳過回合'
                    : '跳過回合',
      tone: isMoonlessBlock || isPyramidSealedPass ? 'debuff' : 'buff',
    },
  ];
  addLog(
    state.logs,
    state.round,
    'action',
    isMoonlessBlock
      ? `${actor.name} 受「無月暗夜」籠罩無法出任何卡牌，跳過本次行動。`
      : noTargetableEnemy
        ? actorIsAnastasiaFront
          ? `${actor.name} 因反世界無可選敵方目標，選擇跳過本次行動。`
          : `${actor.name} 因場上無可選敵方目標（皆處於禁錮狀態），選擇跳過本次行動。`
        : isLuoEmptyHand
          ? `${actor.name} 手牌為零（不視為無手牌），選擇「跳過回合」。`
          : isPyramidSealedPass
            ? `${actor.name} 因手牌受「金字塔」封印無法打出或丟棄，選擇跳過本次出牌輪次。`
            : isEmptyHandPass
              ? `${actor.name} 目前手牌為零（無可出之牌），選擇「跳過回合」。`
              : isTwinNoUsablePass
                ? `${actor.name} 因雙生一方陣亡或無可用目標，手牌皆無法施放，選擇「跳過回合」。`
                : `${actor.name} 手牌僅餘【墮落】，選擇「跳過回合」。`,
    actor.side,
    fighterId
  );

  if (
    isMoonlessBlock ||
    noTargetableEnemy ||
    isLuoEmptyHand ||
    isPyramidSealedPass ||
    isEndaratOnlyFall ||
    isEmptyHandPass ||
    isTwinNoUsablePass
  ) {
    state.moonlessPassCount = (state.moonlessPassCount ?? 0) + 1;
    const eligibleActingCount = [
      ...getAllFighterIds(state.format).map((fid) => state.fighters[fid]),
      ...Object.values(state.summons ?? {}),
    ].filter(
      (f) =>
        isFighterTargetable(f) &&
        f.charId !== 'karma' &&
        !(f.isSummon && f.summonPendingActivation) &&
        (f.id === fighterId ||
          f.hand.length > 0 ||
          (!f.isSummon && (f.charId === 'luoluowei' || f.charId === 'vivian_anastasia')))
    ).length;
    if (state.moonlessPassCount >= Math.max(1, eligibleActingCount)) {
      state.moonlessPassCount = 0;
      addLog(
        state.logs,
        state.round,
        'system',
        isMoonlessBlock
          ? `場上存活角色皆受「無月暗夜」限制無法出牌，第 ${state.round} 回合結束！`
          : isLuoEmptyHand || isEndaratOnlyFall || isEmptyHandPass || isTwinNoUsablePass
            ? `場上行動者皆已跳過回合，第 ${state.round} 回合結束！`
            : isPyramidSealedPass
              ? `場上行動者皆已跳過出牌輪次，第 ${state.round} 回合結束！`
              : `場上行動者已無可攻擊目標，第 ${state.round} 回合結束！`
      );
      advanceRound(state, effects, soundFlags);
    } else {
      advanceTurnToNextLivingFighter(state, fighterId, effects);
    }
  } else {
    state.moonlessPassCount = 0;
    advanceTurnToNextLivingFighter(state, fighterId, effects);
  }

  syncSelectedTargets(state);

  const finalWinner = checkWinner(state);
  if (finalWinner && !state.winner) {
    state.winner = finalWinner;
  }

  const audioEvents = appendEndAudioEvents(state, aliveBefore, [
    makeAudioEvent(isMoonlessBlock ? 'status_debuff' : 'discard'),
  ]);

  return { nextState: state, effects, soundHint: state.winner ? 'ko' : 'buff', audioEvents };
}

export function canDiscardCards(
  state: BattleState,
  fighterId: CombatantId,
  cardUids?: string[]
): boolean {
  if (
    state.winner ||
    state.shulkVisionPendingQueue.length > 0 ||
    state.ailanImprisonPendingQueue.length > 0 ||
    state.activeFighterId !== fighterId ||
    state.actionsRemaining <= 0
  ) {
    return false;
  }
  if (isKagetsukiMoonlessBlocked(state, fighterId)) {
    return false;
  }
  const actor = getFighter(state, fighterId);
  if (!actor || !isFighterTargetable(actor) || actor.hand.length === 0) return false;
  if (actor.isSummon && actor.summonPendingActivation) return false;
  if (cardUids !== undefined) {
    const uniqueUids = Array.from(new Set(cardUids));
    const maxDiscard = actor.charId === 'ine' && !actor.isSummon ? 2 : 1;
    if (uniqueUids.length < 1 || uniqueUids.length > maxDiscard) return false;
    return uniqueUids.every((uid) => {
      const card = actor.hand.find((c) => c.uid === uid);
      return Boolean(card && !isCardPyramidSealed(card));
    });
  }
  return actor.hand.some((c) => !isCardPyramidSealed(c));
}

export function discardCards(
  currentState: BattleState,
  fighterId: CombatantId,
  cardUidOrUids: string | string[]
): PlayCardOutcome {
  const uniqueUids = Array.from(
    new Set(Array.isArray(cardUidOrUids) ? cardUidOrUids : [cardUidOrUids])
  );
  if (!canDiscardCards(currentState, fighterId, uniqueUids)) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const state = cloneBattleState(currentState);
  const aliveBefore = captureAliveSnapshot(state);
  state.turnSequence += 1;
  state.moonlessPassCount = 0;

  const actor = { ...getFighter(state, fighterId) };
  const side = actor.side;
  const discardedCards: CardInstance[] = [];
  for (const uid of uniqueUids) {
    const idx = actor.hand.findIndex((c) => c.uid === uid);
    if (idx === -1) {
      return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
    }
    const [removed] = actor.hand.splice(idx, 1);
    const { pyramidSealedRounds: _clearedSeal, ...cleanRemoved } = removed;
    actor.deck.push(cleanRemoved);
    discardedCards.push(removed);
  }

  const hadDiscardBoostBefore = actor.discardSpeedBoostActive;
  actor.discardSpeedBoostActive = true;
  if (!actor.isSummon && actor.charId === 'karma' && actor.karmaDescentLockPlays > 0) {
    actor.karmaDescentLockPlays = Math.max(0, actor.karmaDescentLockPlays - 1);
  }

  // Li discard synergy: discarding「水袖藏刀」、「踏浪遠行」、or「清泉凝望」immediately adds 1「瀑流斬」to hand
  let liGeneratedWaterfall = false;
  if (actor.charId === 'li') {
    for (const dCard of discardedCards) {
      if (LI_DISCARD_TO_WATERFALL_DEFS.has(dCard.defId)) {
        const waterfallSpec = CHARACTERS.li.deckSpec.find((c) => c.id === 'li_waterfall_slash');
        if (waterfallSpec) {
          actor.hand.push({
            uid: nextUid(waterfallSpec.id),
            defId: waterfallSpec.id,
            name: waterfallSpec.name,
            category: waterfallSpec.category,
            summary: waterfallSpec.summary,
            briefDescription: waterfallSpec.briefDescription,
            description: waterfallSpec.description,
            traitLabel: waterfallSpec.traitLabel,
            colorTheme: waterfallSpec.colorTheme,
          });
          liGeneratedWaterfall = true;
        }
      }
    }
  }

  // Celesa discard synergy: discarding any card grants +1「戰術」(up to 10)
  let celesaDiscardedTactics = false;
  let celesaTacticsGained = 0;
  if (!actor.isSummon && actor.charId === 'celesa') {
    const prevStacks = actor.celesaTacticsStacks ?? 0;
    const nextStacks = Math.min(10, prevStacks + 1);
    celesaTacticsGained = nextStacks - prevStacks;
    actor.celesaTacticsStacks = nextStacks;
    celesaDiscardedTactics = true;
  }

  // Ine passive「看破」: every discard adds 1 card to hand + 1/2 chance not to consume an action turn (max once per action opportunity)
  let ineDrawnCard: CardInstance | null = null;
  let ineFreeDiscardTriggered = false;
  if (!actor.isSummon && actor.charId === 'ine') {
    const drawn = actor.deck.shift();
    if (drawn) {
      actor.hand.push(drawn);
      ineDrawnCard = drawn;
    }
    if (!actor.ineFreeDiscardUsedThisAction && Math.random() < 0.5) {
      ineFreeDiscardTriggered = true;
      actor.ineFreeDiscardUsedThisAction = true;
    } else {
      // Consuming this action moves to a fresh action opportunity
      actor.ineFreeDiscardUsedThisAction = false;
    }
  }

  // Luoluowei passive「心盲妄想」: discarding consumes an action turn & grants +15 armor per card (2 rounds)
  let luoArmorGained = 0;
  if (!actor.isSummon && actor.charId === 'luoluowei') {
    for (let i = 0; i < discardedCards.length; i++) {
      actor.timedModifiers.push({
        id: nextUid('luo_arm'),
        label: '心盲棄牌',
        type: 'armor',
        amount: 15,
        roundsRemaining: 2,
      });
      luoArmorGained += 15;
    }
  }

  const recalcActor = recalculateStats(actor, state.climate);
  setFighter(state, fighterId, recalcActor);

  const isLuoBlindDiscard = !actor.isSummon && actor.charId === 'luoluowei';
  const discardedNamesLabel = discardedCards
    .map((c) => (isLuoBlindDiscard && c.defId !== 'luo_delusion' ? '【背面手牌】' : `【${c.name}】`))
    .join('、');
  const effects: FloatingEffect[] = [
    {
      id: nextUid('fx'),
      fighterId,
      side,
      text: `棄牌 · ${discardedCards
        .map((c) => (isLuoBlindDiscard && c.defId !== 'luo_delusion' ? '背面手牌' : c.name))
        .join(' & ')}`,
      tone: 'buff',
    },
  ];
  if (!hadDiscardBoostBefore && recalcActor.charId !== 'karma') {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: '棄牌加速 +2速',
      tone: 'speedUp',
    });
  }
  if (luoArmorGained > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: `心盲棄牌 +${luoArmorGained}甲(2T)`,
      tone: 'buff',
    });
  }
  if (celesaDiscardedTactics) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text:
        celesaTacticsGained > 0
          ? `棄牌戰術 +1 (${recalcActor.celesaTacticsStacks}/10)`
          : '戰術已滿 (10/10)',
      tone: 'buff',
    });
  }
  if (liGeneratedWaterfall) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: '獲得【瀑流斬】',
      tone: 'buff',
    });
  }
  if (ineDrawnCard) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: ineFreeDiscardTriggered ? `看破補牌 · 不耗輪次！` : `看破補牌【${ineDrawnCard.name}】`,
      tone: 'buff',
    });
  }
  const soundFlags = { parry: false, heavy: false, slash: false };

  const anyFreeDiscardTriggered = ineFreeDiscardTriggered;
  addLog(
    state.logs,
    state.round,
    'action',
    recalcActor.charId === 'karma'
      ? `${recalcActor.name} 消耗本次反擊機會，丟棄了手牌${discardedNamesLabel}。`
      : anyFreeDiscardTriggered
        ? `${recalcActor.name} 丟棄了手牌${discardedNamesLabel}並觸發「看破」（未消耗出牌輪次！）${
            hadDiscardBoostBefore
              ? '，棄牌加速 +2 維持至下次出牌'
              : `，速度提升 2 點至 ${recalcActor.speed}（持續至下次出牌，不可疊加）`
          }${luoArmorGained > 0 ? `，並獲得 ${luoArmorGained} 點護甲（持續 2 回合）` : ''}。`
        : `${recalcActor.name} 消耗 1 次出牌機會，丟棄了手牌${discardedNamesLabel}${
            hadDiscardBoostBefore
              ? '（棄牌加速 +2 維持至下次出牌）'
              : `，速度提升 2 點至 ${recalcActor.speed}（持續至下次出牌，不可疊加）`
          }${luoArmorGained > 0 ? `，並獲得 ${luoArmorGained} 點護甲（持續 2 回合）` : ''}。`,
    side,
    fighterId
  );

  if (celesaDiscardedTactics) {
    addLog(
      state.logs,
      state.round,
      'buff',
      celesaTacticsGained > 0
        ? `🎖️ ${recalcActor.name} 棄牌觸發「兵權」，額外獲得 1 層「戰術」（目前 ${recalcActor.celesaTacticsStacks}/10，攻 +${recalcActor.celesaTacticsStacks * 4}%）！`
        : `🎖️ ${recalcActor.name} 棄牌觸發「兵權」，「戰術」已達上限 10/10 層。`,
      side,
      fighterId
    );
  }

  if (liGeneratedWaterfall) {
    addLog(
      state.logs,
      state.round,
      'buff',
      `🌊 ${recalcActor.name} 丟棄${discardedNamesLabel}觸發棄牌生流，將一張【瀑流斬】加入手牌！`,
      side,
      fighterId
    );
  }

  if (ineDrawnCard) {
    addLog(
      state.logs,
      state.round,
      'buff',
      `🗡️ ${recalcActor.name} 觸發被動「看破」，棄牌後補入一張【${ineDrawnCard.name}】至手牌${
        ineFreeDiscardTriggered ? '（50% 機率判定成功：本次棄牌未消耗出牌輪次！）' : ''
      }！`,
      side,
      fighterId
    );
  }

  const updatedActor = getFighter(state, fighterId);
  const holdRoundEnd = getHoldCardRoundEndInfo(updatedActor);
  const isEmptyHandForRound =
    updatedActor.hand.length === 0 && updatedActor.charId !== 'luoluowei';
  if (isEmptyHandForRound || holdRoundEnd) {
    if (holdRoundEnd) {
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: holdRoundEnd.fxText,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        `${holdRoundEnd.logMessage}，第 ${state.round} 回合結束！`,
        side,
        fighterId
      );
    } else {
      addLog(
        state.logs,
        state.round,
        'system',
        `${updatedActor.name} 手牌已空，第 ${state.round} 回合結束！`,
        side,
        fighterId
      );
    }
    advanceRound(state, effects, soundFlags);
  } else if (updatedActor.charId === 'karma' || state.interruptedTurnContext) {
    resolveNextKarmaOrResumeTurn(state, effects, soundFlags);
  } else if (!ineFreeDiscardTriggered) {
    let extraActionGranted = 0;
    if (
      updatedActor.charId === 'celesa' &&
      !updatedActor.isSummon &&
      updatedActor.celesaTacticsStacks >= 8 &&
      !updatedActor.celesaBonusActionUsedThisTurn
    ) {
      setFighter(state, fighterId, {
        ...updatedActor,
        celesaBonusActionUsedThisTurn: true,
      });
      extraActionGranted = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '兵權 ≥8 戰術 · 再出+1張',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🎖️ ${updatedActor.name} 的「戰術」已達 ${updatedActor.celesaTacticsStacks} 層（≥8），觸發被動「兵權」本次出牌多出 1 張！`,
        side,
        fighterId
      );
    }
    state.actionsTotalThisTurn += extraActionGranted;
    state.actionsRemaining = Math.max(0, state.actionsRemaining - 1 + extraActionGranted);
    if (state.actionsRemaining <= 0) {
      advanceTurnToNextLivingFighter(state, fighterId, effects);
    }
  }

  syncSelectedTargets(state);

  const finalWinner = checkWinner(state);
  if (finalWinner && !state.winner) {
    state.winner = finalWinner;
  }

  const audioEvents = appendEndAudioEvents(state, aliveBefore, [
    makeAudioEvent('discard'),
  ]);

  return {
    nextState: state,
    effects,
    soundHint: state.winner ? 'ko' : 'buff',
    audioEvents,
  };
}

export interface PlayCardOutcome {
  nextState: BattleState;
  effects: FloatingEffect[];
  soundHint: 'slash' | 'heavySlash' | 'parry' | 'buff' | 'ko';
  audioEvents: CombatAudioEvent[];
}

interface DamageParams {
  state: BattleState;
  attackerId: CombatantId;
  targetId: CombatantId;
  rawDamage: number;
  ignoreArmor: boolean;
  bypassAllDefense?: boolean;
  bypassCelesaSummonAbsorb?: boolean;
  canTriggerReflect: boolean;
  cannotBeDodged?: boolean;
  isDirectAttack: boolean;
  isSharedDamage?: boolean;
  isAoe?: boolean;
  isOverflowDamage?: boolean;
  allowSummonOverflow?: boolean;
  skipVanguardShare?: boolean;
  label: string;
  effects: FloatingEffect[];
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean };
}

function getFighter(state: BattleState, id: CombatantId): PlayerState {
  if (id.startsWith('summon_')) {
    return state.summons?.[id] as PlayerState;
  }
  return state.fighters[id as FighterId];
}

function setFighter(state: BattleState, id: CombatantId, player: PlayerState) {
  const updated = player.benched ? player : recalculateStats(player, state.climate);
  if (id.startsWith('summon_')) {
    state.summons = {
      ...state.summons,
      [id]: updated,
    };
  } else {
    state.fighters[id as FighterId] = updated;
  }
}

function cloneBattleState(currentState: BattleState): BattleState {
  const cloneFighter = (p: PlayerState): PlayerState => ({
    ...p,
    hand: [...p.hand],
    deck: [...p.deck],
    twinInactiveHand: p.twinInactiveHand ? [...p.twinInactiveHand] : undefined,
    twinInactiveDeck: p.twinInactiveDeck ? [...p.twinInactiveDeck] : undefined,
    timedModifiers: [...p.timedModifiers],
    bladeRecords: [...p.bladeRecords],
    tenkoRecords: [...p.tenkoRecords],
    pendingFollowUps: [...p.pendingFollowUps],
    pendingSpeedBuffs: [...p.pendingSpeedBuffs],
    rememberedCardUids: [...p.rememberedCardUids],
    excludedNextRoundCardUids: [...p.excludedNextRoundCardUids],
    luoEliminatedGuessByCardUid: { ...(p.luoEliminatedGuessByCardUid ?? {}) },
    capacitorSlots: [...(p.capacitorSlots ?? [])],
    vaChaosAtkBuffs: p.vaChaosAtkBuffs ? p.vaChaosAtkBuffs.map((b) => ({ ...b })) : [],
    stats: { ...p.stats },
  });
  const clonedSummons: Record<string, PlayerState> = {};
  for (const [sid, summon] of Object.entries(currentState.summons ?? {})) {
    clonedSummons[sid] = cloneFighter(summon);
  }
  const clonedNegSummons: Record<string, PlayerState> | undefined = currentState.negativeSummons
    ? Object.fromEntries(
        Object.entries(currentState.negativeSummons).map(([sid, s]) => [sid, cloneFighter(s)])
      )
    : undefined;
  return {
    ...currentState,
    turnQueue: [...currentState.turnQueue],
    climate: { ...currentState.climate },
    shulkVisionPendingQueue: [...currentState.shulkVisionPendingQueue],
    shulkActiveVisions: currentState.shulkActiveVisions.map((v) => ({ ...v })),
    ailanImprisonPendingQueue: [...(currentState.ailanImprisonPendingQueue ?? [])],
    moonlessPassCount: currentState.moonlessPassCount ?? 0,
    karmaInterruptQueue: [...(currentState.karmaInterruptQueue ?? [])],
    interruptedTurnContext: currentState.interruptedTurnContext
      ? { ...currentState.interruptedTurnContext }
      : null,
    fighters: {
      left_0: cloneFighter(currentState.fighters.left_0),
      left_1: cloneFighter(currentState.fighters.left_1),
      right_0: cloneFighter(currentState.fighters.right_0),
      right_1: cloneFighter(currentState.fighters.right_1),
    },
    summons: clonedSummons,
    negativeFighters: currentState.negativeFighters
      ? {
          left_0: cloneFighter(currentState.negativeFighters.left_0),
          left_1: cloneFighter(currentState.negativeFighters.left_1),
          right_0: cloneFighter(currentState.negativeFighters.right_0),
          right_1: cloneFighter(currentState.negativeFighters.right_1),
        }
      : undefined,
    negativeSummons: clonedNegSummons,
    selectedTargetByTeam: { ...currentState.selectedTargetByTeam },
    selectedNegativeTargetByTeam: currentState.selectedNegativeTargetByTeam
      ? { ...currentState.selectedNegativeTargetByTeam }
      : undefined,
    selectedAllyTargetByTeam: { ...currentState.selectedAllyTargetByTeam },
    climateProfile: currentState.climateProfile ? { ...currentState.climateProfile } : undefined,
    logs: [...currentState.logs],
  };
}

const VISION_TYPE_LABELS: Record<ShulkVisionType, string> = {
  attack: '攻擊',
  heal: '回復',
  speed: '速度',
};

export function getAllowedShulkVisionTypes(shulk: PlayerState): ShulkVisionType[] {
  const all: ShulkVisionType[] = ['attack', 'heal', 'speed'];
  if (!shulk.lastVisionType) return all;
  return all.filter((v) => v !== shulk.lastVisionType);
}

function queueShulkVisions(state: BattleState) {
  // Roencest「本源窺探」triggers once every 2 rounds (Rounds 1, 3, 5, ...)
  if (state.round % 2 !== 1) {
    state.shulkVisionPendingQueue = [];
    return;
  }
  const pending: FighterId[] = [];
  for (const fid of state.turnQueue) {
    const f = getFighter(state, fid);
    if (!canFighterTriggerPassive(f) || f.charId !== 'shulk' || f.isSummon) continue;
    const livingEnemies = getTargetableTeamFighters(state, getEnemySide(f.side));
    if (livingEnemies.length > 0) {
      pending.push(fid as FighterId);
    }
  }
  state.shulkVisionPendingQueue = pending;
}

export function submitShulkVision(
  currentState: BattleState,
  shulkId: FighterId,
  targetId: FighterId,
  visionType: ShulkVisionType
): PlayCardOutcome {
  if (
    currentState.winner ||
    currentState.ailanImprisonPendingQueue.length > 0 ||
    currentState.shulkVisionPendingQueue.length === 0 ||
    currentState.shulkVisionPendingQueue[0] !== shulkId
  ) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const shulk = getFighter(currentState, shulkId);
  const livingEnemies = shulk ? getTargetableTeamFighters(currentState, getEnemySide(shulk.side)) : [];

  if (!shulk || !canFighterTriggerPassive(shulk) || shulk.charId !== 'shulk' || livingEnemies.length === 0) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const target = getFighter(currentState, targetId);
  if (!target || !isFighterTargetable(target) || target.side === shulk.side) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const allowed = getAllowedShulkVisionTypes(shulk);
  if (!allowed.includes(visionType)) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const state = cloneBattleState(currentState);
  state.turnSequence += 1;
  state.shulkVisionPendingQueue.shift();
  const roundsRemaining = visionType === 'attack' ? 2 : 1;
  state.shulkActiveVisions.push({
    shulkId,
    targetId,
    visionType,
    roundsRemaining,
    triggeredThisRound: false,
  });

  const updatedShulk = { ...getFighter(state, shulkId), lastVisionType: visionType };
  setFighter(state, shulkId, updatedShulk);

  // Keep Shulk's Future Vision target and attribute completely hidden from opponents
  const effects: FloatingEffect[] = [];
  addLog(
    state.logs,
    state.round,
    'buff',
    `🔮 ${updatedShulk.name} 凝視懷錶發動了「本源窺探」，已秘密鎖定對手的本源變數。`,
    updatedShulk.side,
    shulkId
  );

  const audioEvents = [makeAudioEvent('attack_arcane')];

  return { nextState: state, effects, soundHint: 'buff', audioEvents };
}

function hasActiveVisionFor(
  state: BattleState,
  actorId: CombatantId,
  visionType: ShulkVisionType
): boolean {
  return state.shulkActiveVisions.some(
    (v) =>
      v.targetId === actorId &&
      v.visionType === visionType &&
      v.roundsRemaining > 0 &&
      !v.triggeredThisRound &&
      canFighterTriggerPassive(getFighter(state, v.shulkId))
  );
}

function triggerShulkVisionReward(
  state: BattleState,
  targetId: CombatantId,
  visionType: ShulkVisionType,
  reasonLabel: string,
  effects: FloatingEffect[]
) {
  const actor = getFighter(state, targetId);
  const matchingEntries = state.shulkActiveVisions.filter(
    (v) =>
      v.targetId === targetId &&
      v.visionType === visionType &&
      v.roundsRemaining > 0 &&
      !v.triggeredThisRound &&
      canFighterTriggerPassive(getFighter(state, v.shulkId))
  );
  const matchingShulkIds = Array.from(new Set(matchingEntries.map((v) => v.shulkId)));
  const typeLabel = VISION_TYPE_LABELS[visionType];

  for (const shulkId of matchingShulkIds) {
    // Enforce max 1 Future Vision trigger per round per Shulk
    const alreadyTriggeredThisRound = state.shulkActiveVisions.some(
      (v) => v.shulkId === shulkId && v.triggeredThisRound
    );
    if (alreadyTriggeredThisRound) continue;

    for (const v of state.shulkActiveVisions) {
      if (v.shulkId === shulkId) {
        v.triggeredThisRound = true;
      }
    }

    let shulk = { ...getFighter(state, shulkId) };
    if (!isFighterAlive(shulk)) continue;

    if (visionType === 'attack') {
      const prevBaseAtk = shulk.baseAtk;
      const nextBaseAtk = Math.max(prevBaseAtk + 1, Math.round(prevBaseAtk * (21 / 20)));
      const atkGain = nextBaseAtk - prevBaseAtk;
      shulk.baseAtk = nextBaseAtk;
      shulk = recalculateStats(shulk, state.climate);
      setFighter(state, shulkId, shulk);

      effects.push({
        id: nextUid('fx'),
        fighterId: shulkId,
        side: shulk.side,
        text: `本源窺探 · 攻擊+${atkGain}`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `🔮 ${shulk.name} 的「本源窺探【${typeLabel}】」應驗！使 ${actor.name} 的${reasonLabel}無效，${shulk.name} 永久提升 5% 攻擊力（+${atkGain}，目前攻擊 ${shulk.atk}）！`,
        shulk.side,
        shulkId
      );
    } else if (visionType === 'heal') {
      shulk.maxHp += 75;
      shulk.hp = Math.min(shulk.maxHp, shulk.hp + 75);
      setFighter(state, shulkId, shulk);

      effects.push({
        id: nextUid('fx'),
        fighterId: shulkId,
        side: shulk.side,
        text: '本源窺探 · +75上限/+75命',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `🔮 ${shulk.name} 的「本源窺探【${typeLabel}】」應驗！使 ${actor.name} 的${reasonLabel}無效，${shulk.name} 永久提升 75 生命上限並回復 75 生命（目前 ${shulk.hp}/${shulk.maxHp}）！`,
        shulk.side,
        shulkId
      );
    } else if (visionType === 'speed') {
      shulk.baseSpeed = Math.round((shulk.baseSpeed + 1.5) * 100) / 100;
      shulk = recalculateStats(shulk, state.climate);
      setFighter(state, shulkId, shulk);

      effects.push({
        id: nextUid('fx'),
        fighterId: shulkId,
        side: shulk.side,
        text: '本源窺探 · 速度+1.5',
        tone: 'speedUp',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `🔮 ${shulk.name} 的「本源窺探【${typeLabel}】」應驗！使 ${actor.name} 的${reasonLabel}無效，${shulk.name} 永久提升 1.5 速度（目前速度 ${shulk.speed}）！`,
        shulk.side,
        shulkId
      );
    }
  }
}

function applySotetsuArmorLossHeal(
  state: BattleState,
  fighterId: CombatantId,
  armorLost: number,
  effects: FloatingEffect[]
) {
  if (state.difficulty === 'simple' || armorLost <= 0) return;
  const p = { ...getFighter(state, fighterId) };
  if (!isFighterAlive(p) || p.charId !== 'sotetsu') return;
  p.sotetsuArmorLostRemainder += armorLost;
  const healSteps = Math.floor(p.sotetsuArmorLostRemainder / 2);
  p.sotetsuArmorLostRemainder = p.sotetsuArmorLostRemainder % 2;
  setFighter(state, fighterId, p);
  if (healSteps > 0 && p.hp < p.maxHp) {
    const missingHp = Math.max(0, p.maxHp - p.hp);
    const healAmt = Math.round(missingHp * (healSteps / 100));
    if (healAmt > 0) {
      applyHealing(state, fighterId, healAmt, '重鎧護甲消散回復', effects);
    }
  }
}

function getHoldCardRoundEndInfo(player: PlayerState): { fxText: string; logMessage: string } | null {
  if (!isFighterAlive(player) || player.hand.length === 0) return null;

  if (
    player.charId === 'idiyas' &&
    player.hand.length < 4 &&
    player.hand.every((c) => c.defId === 'idy_white_shadow')
  ) {
    return {
      fxText: '聖戰於心 · 進入下回合',
      logMessage: `${player.name} 手牌僅餘【白影流光萬破敵】，觸發被動「聖戰於心」視為無手牌`,
    };
  }

  return null;
}

function applyHealing(
  state: BattleState,
  fighterId: CombatantId,
  rawHeal: number,
  sourceLabel: string,
  effects: FloatingEffect[],
  bypassVision = false,
  convertOverhealToBarrier = false,
  healerId?: CombatantId
): number {
  const p = { ...getFighter(state, fighterId) };
  if (!p || !isFighterTargetable(p) || rawHeal <= 0) return 0;

  if (
    !bypassVision &&
    activeCardVisionCtx &&
    activeCardVisionCtx.state === state &&
    p.side === getFighter(state, activeCardVisionCtx.actorId).side &&
    hasActiveVisionFor(state, activeCardVisionCtx.actorId, 'heal')
  ) {
    activeCardVisionCtx.triggeredHeal = true;
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: '本源窺探 · 回復無效',
      tone: 'debuff',
    });
    return 0;
  }

  const healBoostPct = p.timedModifiers
    .filter((m) => m.type === 'heal_boost')
    .reduce((sum, m) => sum + m.amount, 0);

  const healReductionPct = Math.min(
    100,
    p.timedModifiers
      .filter((m) => m.type === 'heal_reduction')
      .reduce((sum, m) => sum + m.amount, 0)
  );

  const adjustedHeal = Math.max(
    0,
    Math.round(rawHeal * (1 + healBoostPct / 100) * (1 - healReductionPct / 100))
  );
  const prevHp = p.hp;
  let actualHeal = 0;
  const isTeammateHealIn2v2 =
    state.format === '2v2' &&
    Boolean(healerId) &&
    healerId !== fighterId &&
    getFighter(state, healerId!)?.side === p.side;
  if (p.charId === 'vivian_anastasia' && !p.isSummon) {
    let rem = adjustedHeal;
    let viv = p.vivianHp ?? 0;
    let ana = p.anastasiaHp ?? 0;
    if (isTeammateHealIn2v2) {
      // 2v2 teammate healing only applies to Vivian
      const toViv = viv > 0 ? Math.min(rem, Math.max(0, 450 - viv)) : 0;
      viv += toViv;
      rem -= toViv;
    } else if (p.twinMode === 'anastasia' && ana > 0) {
      const toAna = Math.min(rem, Math.max(0, 450 - ana));
      ana += toAna;
      rem -= toAna;
      if (rem > 0) {
        const toViv = Math.min(rem, Math.max(0, 450 - viv));
        viv += toViv;
        rem -= toViv;
      }
    } else {
      const toViv = viv > 0 ? Math.min(rem, Math.max(0, 450 - viv)) : 0;
      viv += toViv;
      rem -= toViv;
      if (rem > 0 && ana > 0) {
        const toAna = Math.min(rem, Math.max(0, 450 - ana));
        ana += toAna;
        rem -= toAna;
      }
    }
    p.vivianHp = viv;
    p.anastasiaHp = ana;
    p.hp = viv + ana;
    actualHeal = Math.max(0, p.hp - prevHp);
  } else {
    p.hp = Math.min(p.maxHp, p.hp + adjustedHeal);
    actualHeal = p.hp - prevHp;
  }
  const overflowHeal = Math.max(0, adjustedHeal - actualHeal);

  let barrierGain = 0;
  if (convertOverhealToBarrier && p.hp >= p.maxHp && overflowHeal > 0) {
    barrierGain = Math.max(1, Math.round(overflowHeal * 0.5));
    p.timedModifiers = [
      ...p.timedModifiers,
      {
        id: nextUid('bar'),
        label: '自然屏障',
        type: 'barrier',
        amount: barrierGain,
        roundsRemaining: 2,
      },
    ];
  }

  if (p.charId === 'sotetsu' && actualHeal > 0 && state.difficulty !== 'simple') {
    p.sotetsuHealRecorded = Math.min(150, p.sotetsuHealRecorded + actualHeal);
  }
  setFighter(state, fighterId, p);

  const notes: string[] = [];
  if (healBoostPct > 0) notes.push(`落葉歸根增療 +${healBoostPct}%`);
  if (healReductionPct > 0) notes.push(`降療 -${healReductionPct}%`);
  const note = notes.length > 0 ? `（${notes.join(' · ')}）` : '';

  const unitText = p.charId === 'nitona' ? '% 日光能量' : ' 點生命值';
  const fxHealText = p.charId === 'nitona' ? `+${actualHeal}%` : `+${actualHeal}`;

  if (actualHeal > 0 && barrierGain > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: `${fxHealText} · 屏障+${barrierGain}`,
      tone: 'heal',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🛡️ ${p.name} 透過【${sourceLabel}】恢復了 ${actualHeal}${unitText}，滿血溢出回復（${overflowHeal} 點）以 50% 轉化為 ${barrierGain} 點「屏障」（持續 2 回合）${note}！`,
      p.side,
      fighterId
    );
  } else if (barrierGain > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: `屏障 +${barrierGain} (2T)`,
      tone: 'parry',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🛡️ ${p.name} 生命全滿，【${sourceLabel}】的溢出回復（${overflowHeal} 點）以 50% 轉化為 ${barrierGain} 點「屏障」（總屏障 ${getTotalBarrier(p)} 點，持續 2 回合）${note}！`,
      p.side,
      fighterId
    );
  } else if (actualHeal > 0 || adjustedHeal > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: `${fxHealText} ${sourceLabel}`,
      tone: 'heal',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `${p.name} 透過【${sourceLabel}】恢復了 ${actualHeal}${unitText}${note}！`,
      p.side,
      fighterId
    );
  }
  return actualHeal;
}

function applyTwinSisterHealing(
  state: BattleState,
  fighterId: CombatantId,
  sister: 'vivian' | 'anastasia',
  rawHeal: number,
  sourceLabel: string,
  effects: FloatingEffect[]
): number {
  const p = { ...getFighter(state, fighterId) };
  if (!p || !isFighterAlive(p) || p.charId !== 'vivian_anastasia' || rawHeal <= 0) return 0;

  if (
    activeCardVisionCtx &&
    activeCardVisionCtx.state === state &&
    fighterId === activeCardVisionCtx.actorId &&
    hasActiveVisionFor(state, fighterId, 'heal')
  ) {
    activeCardVisionCtx.triggeredHeal = true;
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: '本源窺探 · 回復無效',
      tone: 'debuff',
    });
    return 0;
  }

  const healBoostPct = p.timedModifiers
    .filter((m) => m.type === 'heal_boost')
    .reduce((sum, m) => sum + m.amount, 0);
  const healReductionPct = Math.min(
    100,
    p.timedModifiers
      .filter((m) => m.type === 'heal_reduction')
      .reduce((sum, m) => sum + m.amount, 0)
  );
  const adjustedHeal = Math.max(
    0,
    Math.round(rawHeal * (1 + healBoostPct / 100) * (1 - healReductionPct / 100))
  );

  let viv = p.vivianHp ?? 0;
  let ana = p.anastasiaHp ?? 0;
  let actual = 0;
  if (sister === 'vivian') {
    if (viv <= 0) return 0;
    actual = Math.min(adjustedHeal, Math.max(0, 450 - viv));
    viv += actual;
    p.vivianHp = viv;
  } else {
    if (ana <= 0) return 0;
    actual = Math.min(adjustedHeal, Math.max(0, 450 - ana));
    ana += actual;
    p.anastasiaHp = ana;
  }
  p.hp = viv + ana;
  setFighter(state, fighterId, p);

  const sisterName = sister === 'vivian' ? 'Vivian' : 'Anastasia';
  if (actual > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: p.side,
      text: `${sisterName} +${actual}`,
      tone: 'heal',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `${sisterName} 透過【${sourceLabel}】恢復了 ${actual} 點生命（${viv}/${ana}）！`,
      p.side,
      fighterId
    );
  }
  return actual;
}

function isTwinSwitchCardDefId(defId: string): boolean {
  return defId === 'va_chaos_transform' || defId === 'va_order_return';
}

function isTwinOneSisterDead(p?: PlayerState | null): boolean {
  return Boolean(
    p &&
      !p.isSummon &&
      p.charId === 'vivian_anastasia' &&
      ((p.vivianHp ?? 0) <= 0 || (p.anastasiaHp ?? 0) <= 0)
  );
}

function purgeTwinSwitchCardsOnDeath(f: PlayerState): PlayerState {
  if (!isTwinOneSisterDead(f)) return f;
  const targetHandCount = f.hand.length;
  const keptHand: CardInstance[] = [];
  const removedFromHand: CardInstance[] = [];
  for (const c of f.hand) {
    if (isTwinSwitchCardDefId(c.defId)) {
      const { pyramidSealedRounds: _clr, ...clean } = c;
      removedFromHand.push(clean);
    } else {
      keptHand.push(c);
    }
  }

  const nextDeck = [...f.deck];
  const skippedSwitch: CardInstance[] = [];
  while (keptHand.length < targetHandCount && nextDeck.length > 0) {
    const drawn = nextDeck.shift();
    if (!drawn) break;
    if (isTwinSwitchCardDefId(drawn.defId)) {
      skippedSwitch.push(drawn);
    } else {
      keptHand.push(drawn);
    }
  }
  if (skippedSwitch.length > 0 || removedFromHand.length > 0) {
    nextDeck.push(...skippedSwitch, ...removedFromHand);
  }

  let nextInactiveHand = f.twinInactiveHand;
  let nextInactiveDeck = f.twinInactiveDeck;
  if (f.twinInactiveHand) {
    const keptInactive: CardInstance[] = [];
    const removedInactive: CardInstance[] = [];
    for (const c of f.twinInactiveHand) {
      if (isTwinSwitchCardDefId(c.defId)) {
        const { pyramidSealedRounds: _clr, ...clean } = c;
        removedInactive.push(clean);
      } else {
        keptInactive.push(c);
      }
    }
    nextInactiveHand = keptInactive;
    if (removedInactive.length > 0) {
      nextInactiveDeck = [...(f.twinInactiveDeck ?? []), ...removedInactive];
    }
  }

  return {
    ...f,
    hand: keptHand,
    deck: nextDeck,
    twinInactiveHand: nextInactiveHand,
    twinInactiveDeck: nextInactiveDeck,
  };
}

function handleAnastasiaDeathCleanup(
  state: BattleState,
  fighterId: CombatantId,
  effects: FloatingEffect[]
) {
  let f = { ...getFighter(state, fighterId) };
  if (!f || f.isSummon || f.charId !== 'vivian_anastasia') return;
  if ((f.anastasiaHp ?? 0) > 0) return;

  f.vaAnastasiaGuardCharges = 0;
  f.vaAnastasiaGuardRounds = 0;
  f.vaChaosAtkBuffs = [];
  if (f.twinMode === 'anastasia' && (f.vivianHp ?? 0) > 0) {
    const vivHand = [...(f.twinInactiveHand ?? [])];
    const vivDeck = [...(f.twinInactiveDeck ?? [])];
    f.twinInactiveHand = [...f.hand];
    f.twinInactiveDeck = [...f.deck];
    f.twinInactiveRound = state.round;
    f.hand = vivHand;
    f.deck = vivDeck;
    f.twinMode = 'vivian';
    f.baseAtk = 45;
    f.title = CHARACTERS.vivian_anastasia.title;
    f.portraitUrl = CHARACTERS.vivian_anastasia.portraitUrl;
  } else {
    f.portraitUrl = CHARACTERS.vivian_anastasia.portraitUrl;
  }
  f = purgeTwinSwitchCardsOnDeath(f);
  setFighter(state, fighterId, recalculateStats(f, state.climate));

  effects.push({
    id: nextUid('fx'),
    fighterId,
    side: f.side,
    text: 'Anastasia 殞落 · 反世界消散',
    tone: 'damage',
  });
  addLog(
    state.logs,
    state.round,
    'ko',
    `🌑 ${f.name} 的「Anastasia」生命耗盡陣亡，【反世界】完全消失，【渾沌轉化】與【秩序再臨】不再出現於手牌！`,
    f.side,
    fighterId
  );
  syncSelectedTargets(state);
}

function handleVivianDeathSwitch(
  state: BattleState,
  fighterId: CombatantId,
  effects: FloatingEffect[]
) {
  let f = { ...getFighter(state, fighterId) };
  if (!f || f.isSummon || f.charId !== 'vivian_anastasia') return;
  if ((f.vivianHp ?? 0) > 0 || (f.anastasiaHp ?? 0) <= 0) return;

  f.vaAnastasiaGuardCharges = 0;
  f.vaAnastasiaGuardRounds = 0;
  if (f.twinMode !== 'anastasia') {
    const anaHand = [...(f.twinInactiveHand ?? [])];
    const anaDeck = [...(f.twinInactiveDeck ?? [])];
    const roundsAway = Math.max(0, state.round - (f.twinInactiveRound ?? state.round));
    if (roundsAway > 0) {
      const skippedSwitch: CardInstance[] = [];
      while (anaHand.length < 4 && anaDeck.length > 0) {
        const drawn = anaDeck.shift();
        if (!drawn) break;
        if (isTwinSwitchCardDefId(drawn.defId)) {
          skippedSwitch.push(drawn);
        } else {
          anaHand.push(drawn);
        }
      }
      if (skippedSwitch.length > 0) anaDeck.push(...skippedSwitch);
    }
    f.twinInactiveHand = [...f.hand];
    f.twinInactiveDeck = [...f.deck];
    f.twinInactiveRound = state.round;
    f.hand = anaHand;
    f.deck = anaDeck;
    f.twinMode = 'anastasia';
    f.baseAtk = 55;
    f.title = '秩序＆渾沌 · Anastasia';
    f.portraitUrl = ANASTASIA_STANCE_PORTRAIT_URL;
    f = purgeTwinSwitchCardsOnDeath(f);
    const updated = recalculateStats(f, state.climate);
    setFighter(state, fighterId, updated);
    if (state.negativeFighters && state.negativeFighters[fighterId as FighterId]) {
      const existingNeg = state.negativeFighters[fighterId as FighterId];
      state.negativeFighters = {
        ...state.negativeFighters,
        [fighterId as FighterId]: {
          ...buildNegativeMirrorCombatant(updated),
          hp: existingNeg.hp,
          vivianHp: existingNeg.vivianHp,
          anastasiaHp: existingNeg.anastasiaHp,
        },
      };
    }
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: updated.side,
      text: 'Vivian 陣亡 · Anastasia 接戰',
      tone: 'damage',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `💔 ${updated.name} 的「Vivian」已陣亡，自動切換為「Anastasia」站至前線（【渾沌轉化】與【秩序再臨】不再出現於手牌，後續攻擊將可直接傷害 Anastasia）！`,
      updated.side,
      fighterId
    );
  } else {
    f = purgeTwinSwitchCardsOnDeath(f);
    setFighter(state, fighterId, recalculateStats(f, state.climate));
  }
  syncSelectedTargets(state);
}

function switchTwinSister(
  state: BattleState,
  fighterId: CombatantId,
  targetSister: 'vivian' | 'anastasia',
  effects: FloatingEffect[]
): boolean {
  const cur = { ...getFighter(state, fighterId) };
  if (!cur || cur.isSummon || cur.charId !== 'vivian_anastasia') return false;
  if (cur.twinMode === targetSister) return false;
  if (targetSister === 'anastasia' && (cur.anastasiaHp ?? 0) <= 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: cur.side,
      text: 'Anastasia 已陣亡 · 無法切換',
      tone: 'debuff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `⚠️ Anastasia 已經陣亡，${cur.name} 無法切換為渾沌形態！`,
      cur.side,
      fighterId
    );
    return false;
  }
  if (targetSister === 'vivian' && (cur.vivianHp ?? 0) <= 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: cur.side,
      text: 'Vivian 已無生命 · 無法切換',
      tone: 'debuff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `⚠️ Vivian 生命已耗盡，${cur.name} 無法切換回秩序形態！`,
      cur.side,
      fighterId
    );
    return false;
  }

  const prevHand = [...cur.hand];
  const prevDeck = [...cur.deck];
  let nextHand = [...(cur.twinInactiveHand ?? [])];
  let nextDeck = [...(cur.twinInactiveDeck ?? [])];
  const inactiveRound = cur.twinInactiveRound ?? state.round;
  if (inactiveRound < state.round) {
    nextHand = nextHand.map((c) => {
      if (!c.pyramidSealedRounds) return c;
      const { pyramidSealedRounds: _clr, ...rest } = c;
      return rest;
    });
    nextDeck = nextDeck.map((c) => {
      if (!c.pyramidSealedRounds) return c;
      const { pyramidSealedRounds: _clr, ...rest } = c;
      return rest;
    });
    while (nextHand.length < 4 && nextDeck.length > 0) {
      const drawn = nextDeck.shift();
      if (drawn) nextHand.push(drawn);
    }
  }

  cur.twinInactiveHand = prevHand;
  cur.twinInactiveDeck = prevDeck;
  cur.twinInactiveRound = state.round;
  cur.hand = nextHand;
  cur.deck = nextDeck;
  cur.twinMode = targetSister;
  if (targetSister === 'vivian') {
    cur.vaChaosAtkBuffs = [];
  }
  cur.baseAtk = targetSister === 'anastasia' ? 55 : 45;
  cur.title = targetSister === 'anastasia' ? '秩序＆渾沌 · Anastasia' : CHARACTERS.vivian_anastasia.title;
  cur.portraitUrl =
    targetSister === 'anastasia'
      ? ANASTASIA_STANCE_PORTRAIT_URL
      : CHARACTERS.vivian_anastasia.portraitUrl;

  const updated = recalculateStats(cur, state.climate);
  setFighter(state, fighterId, updated);
  if (state.negativeFighters && state.negativeFighters[fighterId as FighterId]) {
    const existingNeg = state.negativeFighters[fighterId as FighterId];
    state.negativeFighters = {
      ...state.negativeFighters,
      [fighterId as FighterId]: {
        ...buildNegativeMirrorCombatant(updated),
        hp: existingNeg.hp,
        vivianHp: existingNeg.vivianHp,
        anastasiaHp: existingNeg.anastasiaHp,
      },
    };
  }

  effects.push({
    id: nextUid('fx'),
    fighterId,
    side: updated.side,
    text: targetSister === 'anastasia' ? '渾沌轉化 · Anastasia！' : '秩序再臨 · Vivian！',
    tone: 'buff',
  });
  addLog(
    state.logs,
    state.round,
    'buff',
    targetSister === 'anastasia'
      ? `🌑 ${updated.name} 發動【渾沌轉化】，改由 Anastasia（攻 ${updated.atk}）站至前線並切換為渾沌牌組，且不消耗出牌輪次！`
      : `🕊️ ${updated.name} 發動【秩序再臨】，改由 Vivian（攻 ${updated.atk}）站回前線並切換為秩序牌組，且不消耗出牌輪次！`,
    updated.side,
    fighterId
  );
  return true;
}

type ReflectableDebuff =
  | { kind: 'bleed'; amount: number }
  | { kind: 'poison'; amount: number }
  | { kind: 'wet'; amount: number; label: string; roundsRemaining: number }
  | { kind: 'speed_debuff'; amount: number; label: string; roundsRemaining: number }
  | { kind: 'heal_reduction'; amount: number; label: string; roundsRemaining: number }
  | { kind: 'demon_grasp'; amount: number; roundsRemaining: number }
  | { kind: 'stun'; amount: number }
  | { kind: 'fumble' }
  | { kind: 'karma_attack_curse' };

function hasDebuffImmunity(player: PlayerState): boolean {
  return player.timedModifiers.some((m) => m.type === 'debuff_immunity');
}

function isLiBleedPoisonImmune(player: PlayerState, debuffLabel: string): boolean {
  return (
    !player.isSummon &&
    !player.isNegativeMirror &&
    player.charId === 'li' &&
    (debuffLabel === '流血' || debuffLabel === '劇毒')
  );
}

function blockIfDebuffImmune(
  state: BattleState,
  targetId: CombatantId,
  debuffLabel: string,
  effects: FloatingEffect[]
): boolean {
  const target = getFighter(state, targetId);
  if (!target || !isFighterTargetable(target)) return false;
  if (hasDebuffImmunity(target)) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: target.side,
      text: '希望之種 · 免疫負面',
      tone: 'parry',
    });
    addLog(
      state.logs,
      state.round,
      'parry',
      `🌱 ${target.name} 受【希望之種】庇護，完全免疫了負面效果「${debuffLabel}」！`,
      target.side,
      targetId
    );
    return true;
  }
  if (isLiBleedPoisonImmune(target, debuffLabel)) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: target.side,
      text: `免疫${debuffLabel}`,
      tone: 'parry',
    });
    addLog(
      state.logs,
      state.round,
      'parry',
      `💧 ${target.name} 的「流水銀刀」體質免疫了「${debuffLabel}」！`,
      target.side,
      targetId
    );
    return true;
  }
  return false;
}

function getKarmaTeammate(state: BattleState, karmaId: CombatantId): PlayerState {
  const karma = getFighter(state, karmaId);
  const livingTeammate = getLivingTeamFighters(state, karma.side).find((f) => f.id !== karmaId);
  return livingTeammate ?? karma;
}

function triggerKarmaEyeForEye(
  state: BattleState,
  victimId: CombatantId,
  debuff: ReflectableDebuff,
  effects: FloatingEffect[]
) {
  if (isReflectingEyeForEye || checkWinner(state)) return;
  const victim = getFighter(state, victimId);
  if (!victim || victim.isSummon) return;
  const teamLiving = getTargetableTeamFighters(state, victim.side);
  // Prefer the victim if it is Karma with charges, otherwise a living Karma teammate
  const karmaHolder =
    (canFighterTriggerPassive(victim) && victim.charId === 'karma' && victim.karmaEyeForEyeCharges > 0
      ? victim
      : teamLiving.find((f) => f.charId === 'karma' && f.karmaEyeForEyeCharges > 0)) ?? null;
  if (!karmaHolder) return;

  const livingEnemies = getTargetableTeamFighters(state, getEnemySide(victim.side));
  if (livingEnemies.length === 0) return;

  const updatedKarma = { ...getFighter(state, karmaHolder.id) };
  updatedKarma.karmaEyeForEyeCharges = Math.max(0, updatedKarma.karmaEyeForEyeCharges - 1);
  setFighter(state, karmaHolder.id, updatedKarma);

  const randomEnemy = livingEnemies[Math.floor(Math.random() * livingEnemies.length)];

  effects.push({
    id: nextUid('fx'),
    fighterId: karmaHolder.id,
    side: updatedKarma.side,
    text: '以眼還眼 · 反咒！',
    tone: 'parry',
  });

  isReflectingEyeForEye = true;
  try {
    let debuffDesc = '';
    const enemyNow = { ...getFighter(state, randomEnemy.id) };
    if (blockIfDebuffImmune(state, randomEnemy.id, '以眼還眼反咒', effects)) {
      return;
    }
    switch (debuff.kind) {
      case 'bleed': {
        if (blockIfDebuffImmune(state, randomEnemy.id, '流血', effects)) {
          return;
        }
        const prev = enemyNow.bleedStacks;
        enemyNow.bleedStacks = Math.min(8, enemyNow.bleedStacks + debuff.amount);
        const added = enemyNow.bleedStacks - prev;
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = `${debuff.amount} 層「流血」`;
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: `以眼還眼·流血+${added > 0 ? added : debuff.amount}`,
          tone: 'debuff',
        });
        break;
      }
      case 'poison': {
        if (blockIfDebuffImmune(state, randomEnemy.id, '劇毒', effects)) {
          return;
        }
        const prev = enemyNow.poisonStacks;
        enemyNow.poisonStacks = Math.min(8, enemyNow.poisonStacks + debuff.amount);
        const added = enemyNow.poisonStacks - prev;
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = `${debuff.amount} 層「劇毒」`;
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: `以眼還眼·劇毒+${added > 0 ? added : debuff.amount}`,
          tone: 'debuff',
        });
        break;
      }
      case 'wet': {
        addWetToFighter(
          state,
          randomEnemy.id,
          debuff.amount,
          '以眼還眼·潮濕',
          debuff.roundsRemaining,
          effects,
          {
            emitFx: true,
            fxText: `以眼還眼·潮濕+${debuff.amount}`,
            triggerEyeForEye: false,
          }
        );
        debuffDesc = `${debuff.amount} 層「潮濕」（${debuff.roundsRemaining} 回合）`;
        break;
      }
      case 'speed_debuff': {
        enemyNow.timedModifiers.push({
          id: nextUid('slow'),
          label: `以眼還眼·${debuff.label}`,
          type: 'speed_debuff',
          amount: debuff.amount,
          roundsRemaining: debuff.roundsRemaining,
        });
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = `速度降低 ${debuff.amount} 點（${debuff.roundsRemaining} 回合）`;
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: `以眼還眼·速度-${debuff.amount}`,
          tone: 'speedDown',
        });
        break;
      }
      case 'heal_reduction': {
        enemyNow.timedModifiers.push({
          id: nextUid('hred'),
          label: `以眼還眼·${debuff.label}`,
          type: 'heal_reduction',
          amount: debuff.amount,
          roundsRemaining: debuff.roundsRemaining,
        });
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = `回復降低 ${debuff.amount}%（${debuff.roundsRemaining} 回合）`;
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: `以眼還眼·降療${debuff.amount}%`,
          tone: 'debuff',
        });
        break;
      }
      case 'demon_grasp': {
        enemyNow.timedModifiers.push({
          id: nextUid('dg'),
          label: '以眼還眼·惡魔之握',
          type: 'demon_grasp',
          amount: debuff.amount,
          roundsRemaining: debuff.roundsRemaining,
          sourceId: karmaHolder.id,
        });
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = '「惡魔之握」';
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: '以眼還眼·惡魔之握',
          tone: 'debuff',
        });
        break;
      }
      case 'stun': {
        enemyNow.stunSkipActions += debuff.amount;
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = `暈眩（錯失 ${debuff.amount} 次出牌）`;
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: '以眼還眼·暈眩！',
          tone: 'debuff',
        });
        break;
      }
      case 'fumble': {
        enemyNow.nextPlayFumble = true;
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = '「下次出牌失手」';
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: '以眼還眼·下次失手！',
          tone: 'debuff',
        });
        break;
      }
      case 'karma_attack_curse': {
        enemyNow.karmaAttackCurseActive = true;
        setFighter(state, randomEnemy.id, enemyNow);
        debuffDesc = '「業之詛咒」（下次攻擊傷害降低 20%）';
        effects.push({
          id: nextUid('fx'),
          fighterId: randomEnemy.id,
          side: enemyNow.side,
          text: '以眼還眼·下次攻-20%',
          tone: 'debuff',
        });
        break;
      }
    }

    addLog(
      state.logs,
      state.round,
      'parry',
      `👁️ ${updatedKarma.name} 觸發【以眼還眼】（剩餘 ${updatedKarma.karmaEyeForEyeCharges} 層），將 ${debuffDesc} 反咒附加給隨機對手 ${randomEnemy.name}！`,
      updatedKarma.side,
      karmaHolder.id
    );
  } finally {
    isReflectingEyeForEye = false;
  }
}

function addWetToFighter(
  state: BattleState,
  targetId: CombatantId,
  amount: number,
  label: string,
  roundsRemaining: number,
  effects: FloatingEffect[],
  opts?: { emitFx?: boolean; fxText?: string; triggerEyeForEye?: boolean }
): number {
  if (amount <= 0) return 0;
  const target = { ...getFighter(state, targetId) };
  if (!isFighterTargetable(target)) return 0;
  if (blockIfDebuffImmune(state, targetId, '潮濕', effects)) {
    return getWetStacks(target);
  }

  target.timedModifiers = [
    ...target.timedModifiers,
    {
      id: nextUid('wet'),
      label,
      type: 'wet',
      amount,
      roundsRemaining,
    },
  ];
  setFighter(state, targetId, target);
  const totalWet = getWetStacks(target);

  if (opts?.emitFx) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: target.side,
      text: opts.fxText ?? `潮濕 +${amount} (共${totalWet}層)`,
      tone: 'debuff',
    });
  }

  // Li passive buff: recover 1/100 of missing HP whenever Li gains「潮濕」
  if (target.charId === 'li') {
    const curLi = getFighter(state, targetId);
    if (isFighterAlive(curLi)) {
      const missingHp = Math.max(0, curLi.maxHp - curLi.hp);
      const healAmt = Math.round(missingHp / 100);
      if (healAmt > 0) {
        applyHealing(state, targetId, healAmt, '潮濕潤澤', effects, true);
      }
    }
  }

  if (opts?.triggerEyeForEye !== false) {
    triggerKarmaEyeForEye(
      state,
      targetId,
      { kind: 'wet', amount, label, roundsRemaining },
      effects
    );
  }

  return totalWet;
}

function checkAndTriggerManasRevive(
  state: BattleState,
  deadFighterId: FighterId,
  effects: FloatingEffect[]
): boolean {
  const dead = getFighter(state, deadFighterId);
  if (isFighterAlive(dead) || dead.benched) return false;
  if (dead.charId !== 'ailan' && dead.ailanDeathErosionStacks >= 8) {
    return false;
  }

  const isSimple = state.difficulty === 'simple';
  const isManasReviveReady = (m: PlayerState) =>
    isSimple ? !m.manasReviveUsed : m.manasReviveRainCooldown === 0;

  const isSelfManasReady = dead.charId === 'manas' && isManasReviveReady(dead);
  const readyAllyManas = isSelfManasReady
    ? null
    : getTargetableTeamFighters(state, dead.side).find(
        (ally) =>
          ally.id !== deadFighterId &&
          ally.charId === 'manas' &&
          isManasReviveReady(ally)
      );
  if (!isSelfManasReady && !readyAllyManas) return false;

  const reviveHp = Math.max(1, Math.round((dead.maxHp * 35) / 100));
  const twinReviveProps =
    dead.charId === 'vivian_anastasia'
      ? (() => {
          const viv = Math.min(450, Math.ceil(reviveHp / 2));
          const ana = Math.min(450, Math.max(0, reviveHp - viv));
          return {
            vivianHp: viv,
            anastasiaHp: ana,
            twinMode: 'vivian' as const,
            baseAtk: 45,
            title: CHARACTERS.vivian_anastasia.title,
            portraitUrl: CHARACTERS.vivian_anastasia.portraitUrl,
          };
        })()
      : {};
  const revived = recalculateStats(
    {
      ...dead,
      ...twinReviveProps,
      hp: reviveHp,
      stunSkipActions: 0,
      ...(isSelfManasReady
        ? isSimple
          ? { manasReviveUsed: true }
          : { manasReviveRainCooldown: 5 }
        : {}),
    },
    state.climate
  );
  setFighter(state, deadFighterId, revived);
  if (dead.charId === 'vivian_anastasia' && (revived.anastasiaHp ?? 0) > 0) {
    refreshNegativeBattlefieldMirrors(state);
  }

  const cooldownMsg = isSimple
    ? '（本場對戰限觸發 1 次，已消耗）'
    : '（需經過 5 次「降雨」氣候才可再次觸發）';

  if (isSelfManasReady) {
    effects.push({
      id: nextUid('fx'),
      fighterId: deadFighterId,
      side: revived.side,
      text: `森隱命息自癒復活 +${reviveHp}`,
      tone: 'heal',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🌿 ${revived.name} 觸發被動「森隱命息」！在自身瀕死時立即復活並恢復 35% 最大生命值（${reviveHp} 點）！${cooldownMsg}`,
      revived.side,
      deadFighterId
    );
    return true;
  }

  const readyManas = readyAllyManas!;
  const updatedManas = {
    ...getFighter(state, readyManas.id),
    ...(isSimple ? { manasReviveUsed: true } : { manasReviveRainCooldown: 5 }),
  };
  setFighter(state, readyManas.id, updatedManas);

  effects.push({
    id: nextUid('fx'),
    fighterId: readyManas.id,
    side: updatedManas.side,
    text: '森隱命息 · 復活隊友！',
    tone: 'buff',
  });
  effects.push({
    id: nextUid('fx'),
    fighterId: deadFighterId,
    side: revived.side,
    text: `森隱命息復活 +${reviveHp}`,
    tone: 'heal',
  });
  addLog(
    state.logs,
    state.round,
    'buff',
    `🌿 ${updatedManas.name} 觸發被動「森隱命息」！將陣亡的隊友 ${revived.name} 立即復活並恢復 35% 最大生命值（${reviveHp} 點）！${cooldownMsg}`,
    updatedManas.side,
    readyManas.id
  );
  return true;
}

function checkAndTriggerAilanPendingRevive(
  state: BattleState,
  deadFighterId: FighterId,
  effects: FloatingEffect[]
): boolean {
  const dead = { ...getFighter(state, deadFighterId) };
  if (
    dead.charId !== 'ailan' ||
    dead.benched ||
    isFighterAlive(dead) ||
    dead.ailanRevivesRemaining <= 0 ||
    dead.ailanPendingReviveRounds > 0
  ) {
    return false;
  }

  const hasLivingTeammate = getLivingTeamFighters(state, dead.side).some(
    (ally) => ally.id !== deadFighterId
  );
  if (!hasLivingTeammate) {
    dead.ailanNextReviveCoffin = false;
    dead.ailanNextReviveReincarnation = false;
    dead.ailanDaylilyPrimed = false;
    setFighter(state, deadFighterId, dead);
    return false;
  }

  const delayRounds = dead.ailanNextReviveCoffin ? 2 : 1;
  dead.ailanRevivesRemaining -= 1;
  dead.ailanPendingReviveRounds = delayRounds;
  dead.ailanPendingCoffinAoE = dead.ailanNextReviveCoffin;
  dead.ailanPendingReincarnation = dead.ailanNextReviveReincarnation;
  dead.ailanNextReviveCoffin = false;
  dead.ailanNextReviveReincarnation = false;
  dead.stunSkipActions = 0;
  dead.bleedStacks = 0;
  dead.poisonStacks = 0;

  const shouldImprison =
    dead.ailanDaylilyPrimed &&
    getTargetableTeamFighters(state, getEnemySide(dead.side)).length > 0;
  dead.ailanDaylilyPrimed = false;
  setFighter(state, deadFighterId, dead);

  if (shouldImprison && !state.ailanImprisonPendingQueue.includes(deadFighterId)) {
    state.ailanImprisonPendingQueue.push(deadFighterId);
  }

  effects.push({
    id: nextUid('fx'),
    fighterId: deadFighterId,
    side: dead.side,
    text: `死亡共鳴 · ${delayRounds}回合後復活`,
    tone: 'buff',
  });
  addLog(
    state.logs,
    state.round,
    'buff',
    `⚔️ ${dead.name} 觸發被動「死亡共鳴」，進入深淵沉眠！將於 ${delayRounds} 回合後滿血復活（剩餘復活次數 ${dead.ailanRevivesRemaining} 次）${
      shouldImprison ? '，並綻放【日光蘭之境】準備禁錮一名對手' : ''
    }！`,
    dead.side,
    deadFighterId
  );
  return true;
}

function grantAilanErosionOnNonAilanDeath(
  state: BattleState,
  deadFighterId: CombatantId,
  effects: FloatingEffect[]
) {
  const dead = getFighter(state, deadFighterId);
  if (!dead || dead.isSummon || dead.charId === 'ailan') return;

  for (const fid of getAllFighterIds(state.format)) {
    const f = getFighter(state, fid);
    if (!canFighterTriggerPassive(f) || f.charId !== 'ailan') continue;
    const nextAilan = recalculateStats(
      {
        ...f,
        ailanDeathErosionStacks: f.ailanDeathErosionStacks + 2,
      },
      state.climate
    );
    setFighter(state, fid, nextAilan);
    effects.push({
      id: nextUid('fx'),
      fighterId: fid,
      side: nextAilan.side,
      text: `死亡侵蝕 +2 (${nextAilan.ailanDeathErosionStacks})`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `⚔️ ${dead.name} 戰敗殞落，引動 ${nextAilan.name} 獲得 2 層「死亡侵蝕」（目前 ${nextAilan.ailanDeathErosionStacks} 層）！`,
      nextAilan.side,
      fid
    );
  }
}

function releaseImprisonedByAilan(
  state: BattleState,
  ailanId: FighterId,
  effects: FloatingEffect[],
  reasonLabel: string
) {
  for (const fid of getAllFighterIds(state.format)) {
    const f = getFighter(state, fid);
    if (f.imprisonedByAilanId !== ailanId) continue;
    const released = recalculateStats({ ...f, imprisonedByAilanId: null }, state.climate);
    setFighter(state, fid, released);
    if (isFighterAlive(released)) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: released.side,
        text: '日光蘭禁錮解除',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🌺 ${reasonLabel}，${released.name} 的「日光蘭禁錮」解除，恢復行動能力！`,
        released.side,
        fid
      );
    }
  }
}

function removeSummonFromState(state: BattleState, summonId: string) {
  if (state.summons && state.summons[summonId]) {
    const nextSummons = { ...state.summons };
    delete nextSummons[summonId];
    state.summons = nextSummons;
  }
  if (state.negativeSummons && state.negativeSummons[summonId]) {
    const nextNegSummons = { ...state.negativeSummons };
    delete nextNegSummons[summonId];
    state.negativeSummons = nextNegSummons;
  }
  state.turnQueue = state.turnQueue.filter((id) => id !== summonId);
}

function finalizeFatalDropIfNeeded(
  state: BattleState,
  targetId: CombatantId,
  wasAliveBefore: boolean,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
) {
  const current = getFighter(state, targetId);
  if (!current || !wasAliveBefore) return;
  if (current.isSummon) {
    if (current.hp <= 0) {
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: current.side,
        text: '召喚物被摧毀！',
        tone: 'damage',
      });
      addLog(
        state.logs,
        state.round,
        'ko',
        `💥 ${current.side === 'left' ? '左方' : '右方'}召喚物【${current.name}】遭到擊毀退場！`,
        current.side,
        targetId
      );
      removeSummonFromState(state, targetId);
      syncSelectedTargets(state);
    }
    return;
  }
  const mainTargetId = targetId as FighterId;
  let dismounted = false;
  let revivedByAilan = false;
  let revivedByManas = false;
  if (current.hp <= 0) {
    dismounted = checkAndTriggerEndaratDismount(state, mainTargetId, effects, soundFlags);
    if (!dismounted) {
      revivedByAilan = checkAndTriggerAilanPendingRevive(state, mainTargetId, effects);
    }
    if (!dismounted && !revivedByAilan) {
      revivedByManas = checkAndTriggerManasRevive(state, mainTargetId, effects);
    }
  }
  const postTarget = getFighter(state, mainTargetId);
  if (!dismounted && !revivedByAilan && !revivedByManas && !isFighterAlive(postTarget)) {
    if (postTarget.charId === 'ailan') {
      releaseImprisonedByAilan(state, mainTargetId, effects, `${postTarget.name} 戰敗退場`);
    }
    if (postTarget.charId === 'celesa') {
      for (const orphan of getOwnerLivingSummons(state, mainTargetId)) {
        removeSummonFromState(state, orphan.id);
      }
    }
    effects.push({
      id: nextUid('fx'),
      fighterId: mainTargetId,
      side: postTarget.side,
      text: '已戰敗！',
      tone: 'damage',
    });
    addLog(
      state.logs,
      state.round,
      'ko',
      `💀 ${postTarget.side === 'left' ? '左方' : '右方'}「${postTarget.name}」戰敗退場！`,
      postTarget.side,
      mainTargetId
    );
    checkAndTriggerKarmaDeath(state, mainTargetId, effects);
    grantAilanErosionOnNonAilanDeath(state, mainTargetId, effects);
  }
}

function applyDeathErosionToFighter(
  state: BattleState,
  targetId: CombatantId,
  amount: number,
  sourceLabel: string,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): boolean {
  if (amount <= 0) return false;
  let target = { ...getFighter(state, targetId) };
  if (!target || target.isSummon || !isFighterTargetable(target)) return false;

  if (target.charId !== 'ailan' && blockIfDebuffImmune(state, targetId, '死亡侵蝕', effects)) {
    return false;
  }

  target.ailanDeathErosionStacks += amount;
  target = recalculateStats(target, state.climate);
  setFighter(state, targetId, target);

  effects.push({
    id: nextUid('fx'),
    fighterId: targetId,
    side: target.side,
    text:
      target.charId === 'ailan'
        ? `死亡侵蝕 +${amount} (${target.ailanDeathErosionStacks})`
        : `死亡侵蝕 +${amount} (${target.ailanDeathErosionStacks}/8)`,
    tone: target.charId === 'ailan' ? 'buff' : 'debuff',
  });
  addLog(
    state.logs,
    state.round,
    target.charId === 'ailan' ? 'buff' : 'action',
    `⚔️ ${target.name} 因【${sourceLabel}】獲得 ${amount} 層「死亡侵蝕」（目前 ${target.ailanDeathErosionStacks}${
      target.charId === 'ailan' ? '' : '/8'
    } 層）！`,
    target.side,
    targetId
  );

  if (target.charId !== 'ailan' && target.ailanDeathErosionStacks >= 8) {
    let condemned = { ...getFighter(state, targetId) };
    const condemnedLoss = Math.max(0, condemned.hp);
    condemned.hp = 0;
    if (condemnedLoss > 0) {
      condemned.stats = {
        ...condemned.stats,
        totalDamageTaken: (condemned.stats.totalDamageTaken ?? 0) + condemnedLoss,
      };
    }
    if (condemned.charId === 'endarat') {
      condemned.stance = 'hell';
    }
    setFighter(state, targetId, condemned);
    soundFlags.heavy = true;
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: condemned.side,
      text: '八層死亡侵蝕 · 即死！',
      tone: 'damage',
    });
    addLog(
      state.logs,
      state.round,
      'ko',
      `💀 ${condemned.name} 身上疊滿 8 層「死亡侵蝕」，觸發深淵即死判定！`,
      condemned.side,
      targetId
    );
    const isSimple = state.difficulty === 'simple';
    const isManasReviveReady = (m: PlayerState) =>
      isSimple ? !m.manasReviveUsed : m.manasReviveRainCooldown === 0;
    const hadManasReviveReady =
      (condemned.charId === 'manas' && isManasReviveReady(condemned)) ||
      getTargetableTeamFighters(state, condemned.side).some(
        (ally) =>
          ally.id !== targetId &&
          ally.charId === 'manas' &&
          isManasReviveReady(ally)
      );
    if (hadManasReviveReady) {
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: condemned.side,
        text: '森隱命息無法復活',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🌿 因 ${condemned.name} 係疊滿 8 層「死亡侵蝕」而死，「森隱命息」無法將其復活！`,
        condemned.side,
        targetId
      );
    }
    if (condemned.charId === 'celesa') {
      for (const orphan of getOwnerLivingSummons(state, targetId)) {
        removeSummonFromState(state, orphan.id);
      }
    }
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: condemned.side,
      text: '已戰敗！',
      tone: 'damage',
    });
    addLog(
      state.logs,
      state.round,
      'ko',
      `💀 ${condemned.side === 'left' ? '左方' : '右方'}「${condemned.name}」戰敗退場！`,
      condemned.side,
      targetId
    );
    checkAndTriggerKarmaDeath(state, targetId as FighterId, effects);
    grantAilanErosionOnNonAilanDeath(state, targetId, effects);
    syncSelectedTargets(state);
  }
  return true;
}

function checkAndTriggerKarmaDeath(
  state: BattleState,
  deadFighterId: FighterId,
  effects: FloatingEffect[]
) {
  const dead = { ...getFighter(state, deadFighterId) };
  if (dead.charId !== 'karma' || isFighterAlive(dead) || dead.karmaDeathTriggered) {
    return;
  }
  dead.karmaDeathTriggered = true;
  setFighter(state, deadFighterId, dead);

  const livingTeammates = getTargetableTeamFighters(state, dead.side).filter(
    (ally) => ally.id !== deadFighterId
  );
  if (livingTeammates.length === 0) return;

  for (const teammate of livingTeammates) {
    const cur = getFighter(state, teammate.id);
    if (!isFighterTargetable(cur)) continue;
    const missingHp = Math.max(0, cur.maxHp - cur.hp);
    const healAmt = Math.round(missingHp * 0.5);
    if (healAmt > 0) {
      applyHealing(state, teammate.id, healAmt, '惡神遺願', effects, true, false, deadFighterId);
    }

    let buffed = { ...getFighter(state, teammate.id) };
    buffed.baseAtk += 70;
    buffed.baseSpeed = Math.round((buffed.baseSpeed + 12) * 100) / 100;
    buffed = recalculateStats(buffed, state.climate);
    setFighter(state, teammate.id, buffed);

    effects.push({
      id: nextUid('fx'),
      fighterId: teammate.id,
      side: buffed.side,
      text: '惡神遺願 · 攻+70 速+12',
      tone: 'buff',
    });
    effects.push({
      id: nextUid('fx'),
      fighterId: teammate.id,
      side: buffed.side,
      text: '速度 +12',
      tone: 'speedUp',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🖤 ${dead.name} 陣亡觸發被動「惡神指引」！隊友 ${buffed.name} 恢復 50% 已損生命${
        healAmt > 0 ? `（+${healAmt}）` : ''
      }，並永久增加 70 點攻擊力（目前 ${buffed.atk}）與 12 點速度（目前 ${buffed.speed}）！`,
      dead.side,
      deadFighterId
    );
  }
}

function applyDirectHpLoss(
  state: BattleState,
  fighterId: CombatantId,
  lossAmount: number,
  label: string,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): number {
  const cur = { ...getFighter(state, fighterId) };
  if (!isFighterTargetable(cur) || lossAmount <= 0) return 0;
  const wasAliveBefore = isFighterAlive(cur);
  const requestedLoss = Math.max(1, Math.round(lossAmount));

  if (cur.charId === 'vivian_anastasia' && !cur.isSummon) {
    const vivBefore = cur.vivianHp ?? 0;
    const anaBefore = cur.anastasiaHp ?? 0;
    let actualLoss = 0;
    if (cur.twinMode === 'anastasia' && anaBefore > 0) {
      actualLoss = Math.min(anaBefore, requestedLoss);
      cur.anastasiaHp = Math.max(0, anaBefore - actualLoss);
    } else if (vivBefore > 0) {
      actualLoss = Math.min(vivBefore, requestedLoss);
      cur.vivianHp = Math.max(0, vivBefore - actualLoss);
    } else if (anaBefore > 0) {
      actualLoss = Math.min(anaBefore, requestedLoss);
      cur.anastasiaHp = Math.max(0, anaBefore - actualLoss);
    }
    cur.hp = (cur.vivianHp ?? 0) + (cur.anastasiaHp ?? 0);
    if (actualLoss > 0) {
      cur.stats = {
        ...cur.stats,
        totalDamageTaken: (cur.stats.totalDamageTaken ?? 0) + actualLoss,
      };
    }
    setFighter(state, fighterId, cur);
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: cur.side,
      text: `-${actualLoss} ${label}`,
      tone: 'trueDamage',
    });
    addLog(
      state.logs,
      state.round,
      'damage',
      `${cur.name} 因「${label}」損失 ${actualLoss} 點生命（Vivian ${cur.vivianHp ?? 0} / Anastasia ${cur.anastasiaHp ?? 0}）。`,
      cur.side,
      fighterId
    );
    if (anaBefore > 0 && (cur.anastasiaHp ?? 0) <= 0 && cur.hp > 0) {
      handleAnastasiaDeathCleanup(state, fighterId, effects);
    }
    if (vivBefore > 0 && (cur.vivianHp ?? 0) <= 0 && (cur.anastasiaHp ?? 0) > 0) {
      handleVivianDeathSwitch(state, fighterId, effects);
    }
    finalizeFatalDropIfNeeded(state, fighterId, wasAliveBefore, effects, soundFlags);
    syncSelectedTargets(state);
    return actualLoss;
  }

  const actualLoss = Math.min(cur.hp, requestedLoss);
  const rawRemainingHp = cur.hp - actualLoss;
  cur.hp = Math.max(0, rawRemainingHp);
  if (actualLoss > 0) {
    cur.stats = {
      ...cur.stats,
      totalDamageTaken: (cur.stats.totalDamageTaken ?? 0) + actualLoss,
    };
  }
  setFighter(state, fighterId, cur);

  const isNitona = cur.charId === 'nitona' && !cur.isSummon;
  effects.push({
    id: nextUid('fx'),
    fighterId,
    side: cur.side,
    text: isNitona ? `-${actualLoss}% ${label}` : `-${actualLoss} ${label}`,
    tone: 'trueDamage',
  });
  addLog(
    state.logs,
    state.round,
    'damage',
    isNitona
      ? `${cur.name} 因「${label}」扣減 ${actualLoss}% 日光能量（剩餘 ${cur.hp}%）。`
      : `${cur.name} 因「${label}」損失 ${actualLoss} 點生命（剩餘 ${cur.hp}/${cur.maxHp}）。`,
    cur.side,
    fighterId
  );

  finalizeFatalDropIfNeeded(state, fighterId, wasAliveBefore, effects, soundFlags);
  syncSelectedTargets(state);
  return actualLoss;
}

function checkAndTriggerEndaratDismount(
  state: BattleState,
  targetId: CombatantId,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): boolean {
  const target = getFighter(state, targetId);
  if (target.charId !== 'endarat' || target.stance !== 'knight' || target.hp > 0) {
    return false;
  }

  const newDeck = buildDeckFromSpecs(
    getEffectiveEndaratHellDeck(normalizeDifficulty(state.difficulty))
  );
  const newHand = newDeck.splice(0, 4);

  const dismounted = recalculateStats(
    {
      ...target,
      stance: 'hell',
      title: '幽魂騎士 · 地獄形態',
      portraitUrl: ENDARAT_HELL_PORTRAIT_URL,
      hp: 700,
      maxHp: 700,
      baseAtk: 120,
      baseSpeed: 16,
      marchStacks: 0,
      timedModifiers: target.timedModifiers.filter(
        (m) => m.type !== 'speed_buff' && m.type !== 'speed_debuff'
      ),
      hand: newHand,
      deck: newDeck,
    },
    state.climate
  );

  setFighter(state, targetId, dismounted);
  soundFlags.heavy = true;

  effects.push({
    id: nextUid('fx'),
    fighterId: targetId,
    side: dismounted.side,
    text: '闇騎下馬 · 地獄降臨！',
    tone: 'buff',
  });
  addLog(
    state.logs,
    state.round,
    'system',
    `🔥 ${dismounted.name} 生命跌破 0，發動被動「闇騎」下馬！重設為 700 生命、120 攻擊、16 速度，切換為【地獄】牌組並重抽 4 張手牌！`,
    dismounted.side,
    targetId
  );

  return true;
}

function applyRoundStartTrample(
  state: BattleState,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
) {
  if (state.difficulty === 'simple') return;
  getAllFighterIds(state.format).forEach((fid) => {
    const knight = getFighter(state, fid);
    if (!canFighterTriggerPassive(knight) || knight.charId !== 'endarat' || knight.stance !== 'knight') {
      return;
    }
    const livingEnemies = getTargetableEnemyCombatants(state, getEnemySide(knight.side));
    if (livingEnemies.length === 0) return;

    addLog(
      state.logs,
      state.round,
      'action',
      `🐎 ${knight.name}（騎士形態）發動能力【踐踏】，對敵方全體造成 2% 最大生命值傷害！`,
      knight.side,
      fid
    );

    for (const enemy of livingEnemies) {
      if (checkWinner(state) || !isFighterTargetable(getFighter(state, enemy.id))) continue;
      const trampleDmg = Math.round(enemy.maxHp / 50);
      if (trampleDmg > 0) {
        applyDamageInstance({
          state,
          attackerId: fid,
          targetId: enemy.id,
          rawDamage: trampleDmg,
          ignoreArmor: false,
          canTriggerReflect: false,
          isDirectAttack: false,
          label: '踐踏',
          effects,
          soundFlags,
        });
      }
    }
  });
}

function getLushadelaTeamHpRatio(state: BattleState, side: PlayerSide): number {
  const members = getTeamFighterIds(side, state.format)
    .map((id) => getFighter(state, id))
    .filter((f) => !f.benched);
  const totalCur = members.reduce((sum, f) => sum + Math.max(0, f.hp), 0);
  const totalMax = members.reduce((sum, f) => sum + Math.max(0, f.maxHp), 0);
  if (totalMax <= 0) return 0;
  return totalCur / totalMax;
}

function triggerLushadelaColdMoon(
  state: BattleState,
  lushadelaId: CombatantId,
  options: {
    baseScale: number;
    sourceLabel: string;
    isRoundStart: boolean;
    consumeBoost: boolean;
  },
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): boolean {
  let lush = { ...getFighter(state, lushadelaId) };
  if (!canFighterTriggerPassive(lush) || lush.charId !== 'lushadela') return false;

  const boostCount = options.consumeBoost ? lush.lushadelaMoonBoostCount : 0;
  if (boostCount > 0) {
    lush.lushadelaMoonBoostCount = 0;
    setFighter(state, lushadelaId, lush);
  }

  const fullMoonActive = isFullMoon(state.climate);
  const rainActive = isRainClimate(state.climate);
  const fullMoonMult = fullMoonActive ? 1.25 : 1;
  const rainMult = rainActive ? 0.5 : 1;
  const effectiveScale =
    Math.round((options.baseScale + boostCount * 0.8) * fullMoonMult * rainMult * 1000) / 1000;
  const scaleModifiers = [
    fullMoonActive ? '滿月+25%' : '',
    rainActive ? `${getRainLabel(state.climate) ?? '降雨'}50%` : '',
  ].filter(Boolean);
  const modifierSuffix = scaleModifiers.length > 0 ? `·${scaleModifiers.join('·')}` : '';
  const scalePctText = `${Math.round(effectiveScale * 100 * 10) / 10}%`;
  const scaleTag =
    effectiveScale !== 1 || scaleModifiers.length > 0
      ? `（×${scalePctText}${modifierSuffix}）`
      : '';
  const teamRatio = getLushadelaTeamHpRatio(state, lush.side);
  const ratioPct = (teamRatio * 100).toFixed(1);
  const livingEnemies = getTargetableEnemyCombatants(state, getEnemySide(lush.side));

  if (teamRatio > 0.66) {
    effects.push({
      id: nextUid('fx'),
      fighterId: lushadelaId,
      side: lush.side,
      text: `冷月長明·輝斬${scaleTag}`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'action',
      `🌙 ${lush.name} 引動「冷月長明」【${options.sourceLabel}】${scaleTag}（己方生命 ${ratioPct}% > 66%），對敵方全體造成當前生命 6.5% 傷害！`,
      lush.side,
      lushadelaId
    );
    for (const enemy of livingEnemies) {
      const freshEnemy = getFighter(state, enemy.id);
      if (checkWinner(state) || !isFighterAlive(freshEnemy)) continue;
      const dmg = Math.max(15, Math.round(freshEnemy.hp * 0.065 * effectiveScale));
      applyDamageInstance({
        state,
        attackerId: lushadelaId,
        targetId: freshEnemy.id,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '冷月長明·輝斬',
        effects,
        soundFlags,
      });
    }
    return true;
  }

  if (teamRatio >= 0.33) {
    const slowAmt = Math.round(2 * effectiveScale * 100) / 100;
    const slowRounds = options.isRoundStart ? 1 : 2;
    effects.push({
      id: nextUid('fx'),
      fighterId: lushadelaId,
      side: lush.side,
      text: `冷月長明·凝寒${scaleTag}`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'action',
      `🌙 ${lush.name} 引動「冷月長明」【${options.sourceLabel}】${scaleTag}（己方生命 ${ratioPct}% 介於 33%～66%），對敵方全體造成 4% 最大生命傷害並降低速度 ${slowAmt}！`,
      lush.side,
      lushadelaId
    );
    for (const enemy of livingEnemies) {
      const freshEnemy = getFighter(state, enemy.id);
      if (checkWinner(state) || !isFighterAlive(freshEnemy)) continue;
      const dmg = Math.max(15, Math.round(freshEnemy.maxHp * 0.04 * effectiveScale));
      applyDamageInstance({
        state,
        attackerId: lushadelaId,
        targetId: freshEnemy.id,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '冷月長明·凝寒',
        effects,
        soundFlags,
      });
      if (
        !checkWinner(state) &&
        isFighterAlive(getFighter(state, freshEnemy.id)) &&
        slowAmt > 0
      ) {
        let slowed = { ...getFighter(state, freshEnemy.id) };
        const currentColdMoonSlow = slowed.timedModifiers
          .filter((m) => m.type === 'speed_debuff' && m.label === '冷月凝寒')
          .reduce((sum, m) => sum + m.amount, 0);
        const actualSlow = Math.max(
          0,
          Math.round(Math.min(slowAmt, 6 - currentColdMoonSlow) * 100) / 100
        );

        if (actualSlow <= 0) {
          const freshLush = getFighter(state, lushadelaId);
          if (isFighterAlive(freshLush)) {
            const selfHeal = Math.max(1, Math.round(freshLush.maxHp * 0.03 * fullMoonMult * rainMult));
            applyHealing(state, lushadelaId, selfHeal, '冷月凝寒·滿限回生', effects);
          }
        } else if (!blockIfDebuffImmune(state, freshEnemy.id, '冷月減速', effects)) {
          slowed.timedModifiers.push({
            id: nextUid('coldmoon_slow'),
            label: '冷月凝寒',
            type: 'speed_debuff',
            amount: actualSlow,
            roundsRemaining: slowRounds,
          });
          slowed = recalculateStats(slowed, state.climate);
          setFighter(state, freshEnemy.id, slowed);
          effects.push({
            id: nextUid('fx'),
            fighterId: freshEnemy.id,
            side: slowed.side,
            text: `速度 -${actualSlow}`,
            tone: 'speedDown',
          });
          triggerKarmaEyeForEye(
            state,
            freshEnemy.id,
            { kind: 'speed_debuff', amount: actualSlow, label: '冷月凝寒', roundsRemaining: slowRounds },
            effects
          );
        }
      }
    }
    return true;
  }

  // ratio < 0.33: Heal self & living ally 17/100 missing HP, +15 armor, +15/100 missing HP barrier
  const buffRounds = options.isRoundStart ? 1 : 2;
  const armorGain = Math.max(1, Math.round(15 * effectiveScale));
  const livingAllies = getTargetableTeamFighters(state, lush.side);
  effects.push({
    id: nextUid('fx'),
    fighterId: lushadelaId,
    side: lush.side,
    text: `冷月長明·柔護${scaleTag}`,
    tone: 'heal',
  });
  addLog(
    state.logs,
    state.round,
    'buff',
    `🌙 ${lush.name} 引動「冷月長明」【${options.sourceLabel}】${scaleTag}（己方生命 ${ratioPct}% < 33%），為己方回復 17% 已損生命並賦予 ${armorGain} 護甲與 15% 已損生命「屏障」！`,
    lush.side,
    lushadelaId
  );

  for (const ally of livingAllies) {
    const curAlly = getFighter(state, ally.id);
    if (!isFighterTargetable(curAlly)) continue;
    const missingBefore = Math.max(0, curAlly.maxHp - curAlly.hp);
    const healAmt = Math.round(missingBefore * 0.17 * effectiveScale);
    const barrierAmt = Math.round(missingBefore * 0.15 * effectiveScale);
    if (healAmt > 0) {
      applyHealing(state, ally.id, healAmt, '冷月長明', effects, false, false, lushadelaId);
    }
    let shielded = { ...getFighter(state, ally.id) };
    if (isFighterTargetable(shielded)) {
      shielded.timedModifiers = [
        ...shielded.timedModifiers,
        {
          id: nextUid('coldmoon_arm'),
          label: '冷月護甲',
          type: 'armor',
          amount: armorGain,
          roundsRemaining: buffRounds,
        },
        ...(barrierAmt > 0
          ? [
              {
                id: nextUid('coldmoon_bar'),
                label: '冷月屏障',
                type: 'barrier' as const,
                amount: barrierAmt,
                roundsRemaining: 2,
              },
            ]
          : []),
      ];
      shielded = recalculateStats(shielded, state.climate);
      setFighter(state, ally.id, shielded);
      effects.push({
        id: nextUid('fx'),
        fighterId: ally.id,
        side: shielded.side,
        text: barrierAmt > 0 ? `+${armorGain}甲 · +${barrierAmt}屏障` : `+${armorGain}護甲`,
        tone: 'parry',
      });
    }
  }
  return true;
}

function applyRoundStartColdMoon(
  state: BattleState,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
) {
  getAllFighterIds(state.format).forEach((fid) => {
    if (checkWinner(state)) return;
    const f = getFighter(state, fid);
    if (!canFighterTriggerPassive(f) || f.charId !== 'lushadela') return;
    triggerLushadelaColdMoon(
      state,
      fid,
      { baseScale: 1, sourceLabel: '每回合判定', isRoundStart: true, consumeBoost: true },
      effects,
      soundFlags
    );
  });
}

function unleashWhiteShadowIfFull(
  state: BattleState,
  fighterId: CombatantId,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): boolean {
  const actor = { ...getFighter(state, fighterId) };
  if (
    !canFighterTriggerPassive(actor) ||
    actor.charId !== 'idiyas' ||
    actor.hand.length < 4 ||
    !actor.hand.every((c) => c.defId === 'idy_white_shadow')
  ) {
    return false;
  }

  const livingEnemies = getTargetableEnemyCombatants(state, getEnemySide(actor.side));
  if (livingEnemies.length === 0) return false;

  const toPlay = actor.hand.splice(0, 4).map(({ pyramidSealedRounds: _, ...cleanCard }) => cleanCard);
  actor.deck.push(...toPlay);
  actor.stats = {
    ...actor.stats,
    cardsPlayed: actor.stats.cardsPlayed + toPlay.length,
  };
  setFighter(state, fighterId, actor);

  effects.push({
    id: nextUid('fx'),
    fighterId,
    side: actor.side,
    text: '白影流光萬破敵！',
    tone: 'buff',
  });
  addLog(
    state.logs,
    state.round,
    'action',
    `${actor.name} 手牌集滿 4 張【白影流光萬破敵】自動全數解放！對敵方全體造成各自最大生命值 30% 不可格檔閃避的破甲傷害！`,
    actor.side,
    fighterId
  );

  for (const enemy of livingEnemies) {
    if (checkWinner(state) || !isFighterAlive(getFighter(state, enemy.id))) continue;
    const dmg = Math.round(enemy.maxHp * 0.3);
    applyDamageInstance({
      state,
      attackerId: fighterId,
      targetId: enemy.id,
      rawDamage: dmg,
      ignoreArmor: true,
      canTriggerReflect: false,
      cannotBeDodged: true,
      isDirectAttack: true,
      isAoe: true,
      label: '白影流光萬破敵',
      effects,
      soundFlags,
    });
  }

  soundFlags.heavy = true;
  return true;
}

function applyDamageInstance(params: DamageParams): number {
  const {
    state,
    attackerId,
    targetId,
    ignoreArmor,
    canTriggerReflect,
    cannotBeDodged = false,
    isDirectAttack,
    label,
    effects,
    soundFlags,
  } = params;

  const target = { ...getFighter(state, targetId) };
  const attacker = { ...getFighter(state, attackerId) };

  if (!target || !attacker || !isFighterTargetable(target)) return 0;

  const wasAliveBefore = isFighterAlive(target);

  let incoming = Math.max(0, Math.round(params.rawDamage));
  if (incoming <= 0) return 0;

  // Track opponent card attack targets for Karma「惡神指引」reactive counter-play
  if (
    activeCardKarmaTracker &&
    activeCardKarmaTracker.state === state &&
    isDirectAttack &&
    attackerId !== targetId &&
    attacker.side !== target.side &&
    attackerId === activeCardKarmaTracker.actorId
  ) {
    activeCardKarmaTracker.attackedTargetIds.add(targetId);
  }

  // -1. Roencest「本源窺探【攻擊】」: negate active card attack damage from marked caster
  if (
    activeCardVisionCtx &&
    activeCardVisionCtx.state === state &&
    attackerId === activeCardVisionCtx.actorId &&
    targetId !== attackerId &&
    hasActiveVisionFor(state, attackerId, 'attack')
  ) {
    activeCardVisionCtx.triggeredAttack = true;
    soundFlags.parry = true;
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: target.side,
      text: '本源窺探 · 攻擊無效',
      tone: 'parry',
    });
    return 0;
  }

  // -0.5. Celesa passive「兵權」: while she has living summons, she can still be targeted,
  // but incoming enemy damage aimed at her is absorbed by her first living summon
  if (
    !target.isSummon &&
    target.charId === 'celesa' &&
    !params.isOverflowDamage &&
    !params.bypassCelesaSummonAbsorb &&
    attackerId !== targetId &&
    attacker.side !== target.side &&
    hasLivingSummons(state, targetId)
  ) {
    const firstSummon = getOwnerLivingSummons(state, targetId)[0];
    if (firstSummon) {
      soundFlags.parry = true;
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: target.side,
        text: `${firstSummon.name} 護主承傷！`,
        tone: 'parry',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `🛡️ ${target.name} 的召喚物【${firstSummon.name}】挺身護主，代為承受來自 ${attacker.name} 的 ${label}！`,
        target.side,
        firstSummon.id
      );
      return applyDamageInstance({
        ...params,
        targetId: firstSummon.id,
        allowSummonOverflow: true,
        skipVanguardShare: true,
      });
    }
  }

  // 0a. Yuyuchen「輪轉時空」: +1/40 (+2.5%) damage dealt per stack, capped at +3/10 (+30%)
  if (
    attacker.charId === 'yuyuchen' &&
    attacker.timeRotationStacks > 0 &&
    attackerId !== targetId &&
    isDirectAttack
  ) {
    incoming = Math.round(incoming * (1 + Math.min(0.3, attacker.timeRotationStacks / 40)));
  }

  // 0a2. Li「流水銀刀」: each stack of「潮濕」on Li provides +1/40 (+2.5%) damage dealt
  if (
    attacker.charId === 'li' &&
    attackerId !== targetId &&
    isDirectAttack
  ) {
    const liWet = getWetStacks(attacker);
    if (liWet > 0) {
      incoming = Math.round(incoming * (1 + liWet / 40));
    }
  }

  // 0b. Shulk「翔」deputy strike bonus: +2/10 (+20%) damage when attacking enemy deputy
  if (
    activeCardVisionCtx &&
    activeCardVisionCtx.state === state &&
    activeCardVisionCtx.shulkDeputyDamageBoost &&
    attackerId === activeCardVisionCtx.actorId &&
    attackerId !== targetId &&
    target.slot === 1 &&
    isDirectAttack
  ) {
    incoming = Math.round(incoming * 1.2);
  }

  // 0b2. Karma attacker curse: opponents who attacked Karma deal -2/10 (-20%) damage on next attack
  if (isDirectAttack && attackerId !== targetId && attacker.side !== target.side) {
    const tracker = activeCardKarmaTracker;
    const insideTrackedCard =
      tracker !== null &&
      tracker.state === state &&
      tracker.actorId === attackerId;
    if (insideTrackedCard && tracker.startedWithKarmaAttackCurse) {
      incoming = Math.round(incoming * 0.8);
      tracker.consumedKarmaAttackCurse = true;
      if (!tracker.emittedKarmaCurseFx) {
        tracker.emittedKarmaCurseFx = true;
        effects.push({
          id: nextUid('fx'),
          fighterId: attackerId,
          side: attacker.side,
          text: '業之詛咒 · 傷害-20%',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🖤 ${attacker.name} 受「業之詛咒」影響，本次攻擊傷害降低 20%！`,
          attacker.side,
          attackerId
        );
      }
    } else if (!insideTrackedCard && attacker.karmaAttackCurseActive) {
      incoming = Math.round(incoming * 0.8);
      setFighter(state, attackerId, { ...getFighter(state, attackerId), karmaAttackCurseActive: false });
      effects.push({
        id: nextUid('fx'),
        fighterId: attackerId,
        side: attacker.side,
        text: '業之詛咒 · 傷害-20%',
        tone: 'debuff',
      });
    }

    // 0b3. Ailan「死亡代償」teammate next attack boost (+25/1000 per erosion stack)
    if (insideTrackedCard && tracker.startedWithAilanDeathPriceAtkBoostPct > 0) {
      const boostPct = tracker.startedWithAilanDeathPriceAtkBoostPct;
      incoming = Math.round(incoming * (1 + boostPct / 100));
      tracker.consumedAilanDeathPriceAtkBoost = true;
      if (!tracker.emittedAilanAtkBoostFx) {
        tracker.emittedAilanAtkBoostFx = true;
        effects.push({
          id: nextUid('fx'),
          fighterId: attackerId,
          side: attacker.side,
          text: `死亡代償 · 傷害+${boostPct}%`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚔️ ${attacker.name} 觸發【死亡代償】深淵增傷，本次攻擊傷害提升 ${boostPct}%！`,
          attacker.side,
          attackerId
        );
      }
    } else if (!insideTrackedCard && (attacker.ailanDeathPriceAtkBoostPct ?? 0) > 0) {
      const boostPct = attacker.ailanDeathPriceAtkBoostPct;
      incoming = Math.round(incoming * (1 + boostPct / 100));
      setFighter(state, attackerId, {
        ...getFighter(state, attackerId),
        ailanDeathPriceAtkBoostPct: 0,
      });
      effects.push({
        id: nextUid('fx'),
        fighterId: attackerId,
        side: attacker.side,
        text: `死亡代償 · 傷害+${boostPct}%`,
        tone: 'buff',
      });
    }

    // 0b4. Luoluowei「盲人指物」: enemy deputy's next dealt damage reduced by 1/2
    if (insideTrackedCard && tracker.startedWithLuoDmgHalved) {
      incoming = Math.round(incoming * 0.5);
      tracker.consumedLuoDmgHalved = true;
      if (!tracker.emittedLuoDmgHalvedFx) {
        tracker.emittedLuoDmgHalvedFx = true;
        effects.push({
          id: nextUid('fx'),
          fighterId: attackerId,
          side: attacker.side,
          text: '盲人指物 · 傷害減半',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🦯 ${attacker.name} 受「盲人指物」影響，本次造成的傷害降低 50%！`,
          attacker.side,
          attackerId
        );
      }
    } else if (!insideTrackedCard && (attacker.luoNextDmgHalvedStacks ?? 0) > 0) {
      incoming = Math.round(incoming * 0.5);
      const curAtt = getFighter(state, attackerId);
      const prevTimers =
        curAtt.luoDmgHalvedTimers && curAtt.luoDmgHalvedTimers.length > 0
          ? curAtt.luoDmgHalvedTimers
          : Array.from({ length: curAtt.luoNextDmgHalvedStacks ?? 0 }, () => 2);
      const nextTimers = prevTimers.slice(1);
      setFighter(state, attackerId, {
        ...curAtt,
        luoDmgHalvedTimers: nextTimers,
        luoNextDmgHalvedStacks: nextTimers.length,
      });
      effects.push({
        id: nextUid('fx'),
        fighterId: attackerId,
        side: attacker.side,
        text: '盲人指物 · 傷害減半',
        tone: 'debuff',
      });
    }
  }

  // 0c. Karma「血債血償」: append stored teammate's last card damage taken onto next direct attack
  if (
    isDirectAttack &&
    attackerId !== targetId &&
    attacker.side !== target.side &&
    attacker.karmaBloodDebtBonus > 0
  ) {
    const debtBonus = attacker.karmaBloodDebtBonus;
    incoming += debtBonus;
    const clearedAttacker = { ...getFighter(state, attackerId), karmaBloodDebtBonus: 0 };
    setFighter(state, attackerId, clearedAttacker);
    effects.push({
      id: nextUid('fx'),
      fighterId: attackerId,
      side: attacker.side,
      text: `血債血償 +${debtBonus}傷`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🩸 ${attacker.name} 觸發【血債血償】，本次攻擊額外附加 ${debtBonus} 點傷害！`,
      attacker.side,
      attackerId
    );
  }

  // 0d. Karma「惡神降臨」: teammate's dealt damage appends 2/100 of target's max HP (2 rounds)
  const isDotOrReflectLabel =
    label === '居合閃反彈' ||
    label === '心合反彈' ||
    label === '索命反彈' ||
    label.startsWith('流血') ||
    label.startsWith('劇毒');
  if (attackerId !== targetId && attacker.side !== target.side && !isDotOrReflectLabel) {
    const totalDescentPct = attacker.timedModifiers
      .filter((m) => m.type === 'karma_descent')
      .reduce((sum, m) => sum + m.amount, 0);
    if (totalDescentPct > 0) {
      const descentBonus = Math.round(target.maxHp * (totalDescentPct / 100));
      if (descentBonus > 0) {
        incoming += descentBonus;
        effects.push({
          id: nextUid('fx'),
          fighterId: targetId,
          side: target.side,
          text: `惡神降臨 +${descentBonus}`,
          tone: 'debuff',
        });
      }
    }
  }

  // 0. Calaway passive「擦槍走火」: 1/5 chance 13/10x damage, 1/5 chance self-inflicted 15/100 max HP damage
  if (attacker.charId === 'calaway' && attackerId !== targetId && isDirectAttack) {
    const misfireRoll = Math.random();
    if (misfireRoll < 0.2) {
      incoming = Math.round(incoming * 1.3);
      effects.push({
        id: nextUid('fx'),
        fighterId: attackerId,
        side: attacker.side,
        text: '擦槍走火 暴擊 1.3×！',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${attacker.name} 觸發被動「擦槍走火」強擊！${label} 傷害提高至 130%（${incoming} 點）！`,
        attacker.side,
        attackerId
      );
    } else if (misfireRoll < 0.4) {
      const selfDmg = Math.round(attacker.maxHp * 0.15);
      effects.push({
        id: nextUid('fx'),
        fighterId: attackerId,
        side: attacker.side,
        text: '擦槍走火！走火自傷',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'damage',
        `${attacker.name} 觸發被動「擦槍走火」意外走火，使自己受到 15% 最大生命值（${selfDmg} 點）的傷害！`,
        attacker.side,
        attackerId
      );
      applyDamageInstance({
        state,
        attackerId,
        targetId: attackerId,
        rawDamage: selfDmg,
        ignoreArmor: true,
        canTriggerReflect: false,
        cannotBeDodged: true,
        isDirectAttack: false,
        label: '擦槍走火',
        effects,
        soundFlags,
      });
    }
  }

  // Re-check target alive status after potential misfire recursion
  let currentTarget = { ...getFighter(state, targetId) };
  if (!isFighterAlive(currentTarget)) return 0;

  // 1. Check Shadow Assassin Dodge (霧隱 guaranteed dodge)
  if (!cannotBeDodged && isDirectAttack && currentTarget.dodgeStacks > 0) {
    currentTarget.dodgeStacks -= 1;
    currentTarget.stats = {
      ...currentTarget.stats,
      totalDamageBlocked: currentTarget.stats.totalDamageBlocked + incoming,
    };
    setFighter(state, targetId, currentTarget);
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: '閃避！',
      tone: 'parry',
    });
    soundFlags.parry = true;
    addLog(
      state.logs,
      state.round,
      'parry',
      `${currentTarget.name} 發動「霧隱」閃避了 ${label}（${incoming} 點傷害無效）！`,
      currentTarget.side,
      targetId
    );
    return 0;
  }

  // 1b. Check Shulk「翔」1v1 Dodge (first 2 incoming direct attacks next round have 3/10 dodge chance)
  if (!cannotBeDodged && isDirectAttack && currentTarget.shulkJumpDodgeCharges > 0) {
    currentTarget.shulkJumpDodgeCharges -= 1;
    if (Math.random() < 0.3) {
      currentTarget.stats = {
        ...currentTarget.stats,
        totalDamageBlocked: currentTarget.stats.totalDamageBlocked + incoming,
      };
      setFighter(state, targetId, currentTarget);
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: '襲 · 閃避！',
        tone: 'parry',
      });
      soundFlags.parry = true;
      addLog(
        state.logs,
        state.round,
        'parry',
        `🕊️ ${currentTarget.name} 觸發秘式【襲】身法（30% 機率），閃避了 ${label}（${incoming} 點傷害無效，剩餘 ${currentTarget.shulkJumpDodgeCharges} 次判定）！`,
        currentTarget.side,
        targetId
      );
      return 0;
    }
    setFighter(state, targetId, currentTarget);
  }

  // 2. Check 居合閃 (blocks next incoming damage instance and reflects 75%; +20% in Rain climate)
  if (canTriggerReflect && currentTarget.iaiParryStacks > 0) {
    currentTarget.iaiParryStacks -= 1;
    const rainBoosted = isRainClimate(state.climate);
    const reflectDmg = Math.round(
      rainBoosted ? incoming * (3 / 4) * (6 / 5) : incoming * (3 / 4)
    );
    currentTarget.stats = {
      ...currentTarget.stats,
      totalDamageBlocked: currentTarget.stats.totalDamageBlocked + incoming,
      parriesTriggered: currentTarget.stats.parriesTriggered + 1,
    };
    setFighter(state, targetId, currentTarget);

    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: rainBoosted ? '居合閃 格檔（雨勢增幅）' : '居合閃 格檔',
      tone: 'parry',
    });
    soundFlags.parry = true;
    addLog(
      state.logs,
      state.round,
      'parry',
      `${currentTarget.name} 觸發【居合閃】完全抵擋 ${label}（${incoming} 傷害），並反彈 ${reflectDmg} 點傷害給 ${attacker.name}${
        rainBoosted ? '（降雨增幅 +20%）' : ''
      }！`,
      currentTarget.side,
      targetId
    );

    if (reflectDmg > 0 && attackerId !== targetId && isFighterAlive(getFighter(state, attackerId))) {
      applyDamageInstance({
        state,
        attackerId: targetId,
        targetId: attackerId,
        rawDamage: reflectDmg,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '居合閃反彈',
        effects,
        soundFlags,
      });
    }
    return 0;
  }

  // 2b. 2v2 Vanguard Damage Sharing: when Deputy takes non-self damage while Vanguard is alive, Vanguard (or Vanguard Celesa's living summons) absorbs 65% (Nitona is immune to Vanguard share)
  if (
    !params.isSharedDamage &&
    !params.isOverflowDamage &&
    !params.skipVanguardShare &&
    !currentTarget.isSummon &&
    currentTarget.charId !== 'nitona' &&
    state.format === '2v2' &&
    attackerId !== targetId &&
    currentTarget.slot === 1 &&
    !currentTarget.benched &&
    incoming > 0
  ) {
    const vanguard = getTargetableTeamFighters(state, currentTarget.side).find(
      (f) => f.slot === 0 && f.id !== targetId
    );
    if (vanguard) {
      const sharedDmg = Math.round(incoming * 0.65);
      const selfRemainDmg = Math.max(0, incoming - sharedDmg);
      if (sharedDmg > 0) {
        incoming = selfRemainDmg;
        const vanguardSummons =
          vanguard.charId === 'celesa' ? getOwnerLivingSummons(state, vanguard.id) : [];
        if (vanguardSummons.length > 0) {
          const perSummonBase = Math.floor(sharedDmg / vanguardSummons.length);
          const remainder = sharedDmg % vanguardSummons.length;
          addLog(
            state.logs,
            state.round,
            'action',
            `🛡️ 先鋒 ${vanguard.name} 號令 ${vanguardSummons.length} 台召喚物護衛副將 ${currentTarget.name}，平均分擔 65% 傷害（共 ${sharedDmg} 點原始傷）！`,
            vanguard.side,
            vanguard.id
          );
          vanguardSummons.forEach((summon, idx) => {
            const shareAmt = perSummonBase + (idx < remainder ? 1 : 0);
            if (shareAmt <= 0 || !isFighterAlive(getFighter(state, summon.id))) return;
            effects.push({
              id: nextUid('fx'),
              fighterId: summon.id,
              side: summon.side,
              text: `代主分擔 (${shareAmt})`,
              tone: 'parry',
            });
            applyDamageInstance({
              state,
              attackerId,
              targetId: summon.id,
              rawDamage: shareAmt,
              ignoreArmor: params.ignoreArmor,
              canTriggerReflect: false,
              cannotBeDodged: true,
              isDirectAttack: false,
              isSharedDamage: true,
              label: `${label}·召喚物分擔`,
              effects,
              soundFlags,
            });
          });
        } else {
          effects.push({
            id: nextUid('fx'),
            fighterId: vanguard.id,
            side: vanguard.side,
            text: `先鋒分擔65% (${sharedDmg})`,
            tone: 'parry',
          });
          addLog(
            state.logs,
            state.round,
            'action',
            `🛡️ 前鋒 ${vanguard.name} 護衛副將 ${currentTarget.name}，分擔了 65% 傷害（${sharedDmg} 點原始傷）！`,
            vanguard.side,
            vanguard.id
          );
          applyDamageInstance({
            state,
            attackerId,
            targetId: vanguard.id,
            rawDamage: sharedDmg,
            ignoreArmor: params.ignoreArmor,
            canTriggerReflect: false,
            cannotBeDodged: true,
            isDirectAttack: false,
            isSharedDamage: true,
            label: `${label}·先鋒分擔`,
            effects,
            soundFlags,
          });
        }
        currentTarget = { ...getFighter(state, targetId) };
        if (!isFighterAlive(currentTarget)) return 0;
      }
    }
  }

  // Roll Ine passive「看破」: 1/2 chance for direct attacks to ignore armor, barriers, and ALL damage reduction
  const bypassDefense =
    Boolean(params.bypassAllDefense) ||
    (attacker.charId === 'ine' &&
      !attacker.isSummon &&
      isDirectAttack &&
      attackerId !== targetId &&
      Math.random() < 0.5);
  const effectiveIgnoreArmor = ignoreArmor || bypassDefense;
  if (bypassDefense) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: '看破 · 無視減傷屏障',
      tone: 'trueDamage',
    });
  }

  // 3. Universal Armor percentage DR (1 armor = 7/1000 damage reduction for all characters, max 100%)
  let afterArmor = incoming;
  let totalBlocked = 0;
  let consumedBoneArmor = 0;
  if (!effectiveIgnoreArmor && currentTarget.armor > 0) {
    const drRatio = Math.min(1, (currentTarget.armor * 7) / 1000);
    afterArmor = Math.max(0, Math.round(incoming * (1 - drRatio)));
    totalBlocked += Math.max(0, incoming - afterArmor);
  }

  // Karma「不祥遺骨」: bone armor lasts until target is next attacked (consumed on direct attack)
  if (isDirectAttack && currentTarget.karmaBoneArmor > 0) {
    consumedBoneArmor = currentTarget.karmaBoneArmor;
    currentTarget.karmaBoneArmor = 0;
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: `不祥遺骨消散 (-${consumedBoneArmor}甲)`,
      tone: 'debuff',
    });
  }

  // 3b. Damage Reduction effects (Idiyas「聖戰於心」+ Yuyuchen「輪轉時空」max 40% + Ailan「死亡侵蝕」max 30% + timed modifiers)
  if (!bypassDefense) {
    const whiteShadowCount =
      currentTarget.charId === 'idiyas'
        ? currentTarget.hand.filter((c) => c.defId === 'idy_white_shadow').length
        : 0;
    const timeRotationDrPct =
      currentTarget.charId === 'yuyuchen' ? Math.min(40, currentTarget.timeRotationStacks * 2) : 0;
    const ailanErosionDrPct =
      currentTarget.charId === 'ailan'
        ? Math.min(30, (currentTarget.ailanDeathErosionStacks ?? 0) * 3)
        : 0;
    const timedDrPct = currentTarget.timedModifiers
      .filter((m) => m.type === 'damage_reduction')
      .reduce((sum, m) => sum + m.amount, 0);
    const totalDrPct = Math.min(
      100,
      whiteShadowCount * 13 + timeRotationDrPct + ailanErosionDrPct + timedDrPct
    );

    if (totalDrPct > 0 && afterArmor > 0) {
      const afterPctDr = Math.max(0, Math.round(afterArmor * (1 - totalDrPct / 100)));
      totalBlocked += Math.max(0, afterArmor - afterPctDr);
      afterArmor = afterPctDr;
    }

    if (currentTarget.halfDamageShieldStacks > 0 && afterArmor > 0) {
      currentTarget.halfDamageShieldStacks -= 1;
      const afterHalf = Math.max(0, Math.round(afterArmor * 0.5));
      totalBlocked += Math.max(0, afterArmor - afterHalf);
      afterArmor = afterHalf;
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: '剛盾減半',
        tone: 'parry',
      });
    }

    if (currentTarget.shulkShieldCharges > 0 && afterArmor > 0) {
      currentTarget.shulkShieldCharges -= 1;
      const afterMonadoShield = Math.max(0, Math.round(afterArmor * 0.35));
      totalBlocked += Math.max(0, afterArmor - afterMonadoShield);
      afterArmor = afterMonadoShield;
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `守 -65% (${currentTarget.shulkShieldCharges})`,
        tone: 'parry',
      });
    }

    if (currentTarget.liWaterShieldCharges > 0 && afterArmor > 0) {
      currentTarget.liWaterShieldCharges -= 1;
      const afterWaterSleeve = Math.max(0, Math.round(afterArmor * 0.6));
      totalBlocked += Math.max(0, afterArmor - afterWaterSleeve);
      afterArmor = afterWaterSleeve;
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `水袖減傷 -40% (${currentTarget.liWaterShieldCharges})`,
        tone: 'parry',
      });
    }

    if (currentTarget.celesaRetreatDrCharges > 0 && afterArmor > 0) {
      currentTarget.celesaRetreatDrCharges -= 1;
      const afterRetreat = Math.max(0, Math.round(afterArmor * 0.25));
      totalBlocked += Math.max(0, afterArmor - afterRetreat);
      afterArmor = afterRetreat;
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `掩護撤退 -75% (${currentTarget.celesaRetreatDrCharges})`,
        tone: 'parry',
      });
    }
  }

  if (totalBlocked > 0) {
    currentTarget.stats = {
      ...currentTarget.stats,
      totalDamageBlocked: currentTarget.stats.totalDamageBlocked + totalBlocked,
    };
  }

  // 4. Check 曉 passive「心合鋒刃」: 1/10 chance to parry, halve damage, reflect 1/4
  let finalDamage = afterArmor;
  let shinaiTriggered = false;
  let shinaiReflect = 0;

  if (!bypassDefense && canTriggerReflect && currentTarget.charId === 'akatsuki' && afterArmor > 0) {
    if (Math.random() < 0.1) {
      shinaiTriggered = true;
      finalDamage = Math.round(afterArmor * 0.5);
      shinaiReflect = Math.round(afterArmor * 0.25);
      currentTarget.stats = {
        ...currentTarget.stats,
        totalDamageBlocked: currentTarget.stats.totalDamageBlocked + (afterArmor - finalDamage),
        parriesTriggered: currentTarget.stats.parriesTriggered + 1,
      };
    }
  }

  // 4a. Karma「詛咒儀式」: permanent +15/1000 (+1.5%) incoming damage taken per stack
  if (currentTarget.karmaCurseVulnStacks > 0 && finalDamage > 0) {
    finalDamage = finalDamage * (1 + (currentTarget.karmaCurseVulnStacks * 15) / 1000);
  }

  // 4a2. Manas Storm vulnerability: +2/10 (+20%) incoming damage taken in「暴風雨」
  if (currentTarget.charId === 'manas' && isStormClimate(state.climate) && finalDamage > 0) {
    finalDamage = finalDamage * 1.2;
  }

  // 4a3. Sotetsu & Akatsuki Moonless Night vulnerability: +15/100 (+15%) incoming damage taken in「無月暗夜」
  if (
    (currentTarget.charId === 'sotetsu' || currentTarget.charId === 'akatsuki') &&
    isMoonlessNight(state.climate) &&
    finalDamage > 0
  ) {
    finalDamage = finalDamage * 1.15;
  }

  // 4a4. Luoluowei Night-type climate DR: -1/10 (-10%) incoming damage taken in「黑夜」類型氣候
  if (
    !bypassDefense &&
    !currentTarget.isSummon &&
    currentTarget.charId === 'luoluowei' &&
    isNightClimate(state.climate) &&
    finalDamage > 0
  ) {
    finalDamage = finalDamage * 0.9;
  }

  finalDamage = Math.max(0, Math.round(finalDamage));

  // 4b. Li passive「流水銀刀」: single-hit damage cap at 17/100 max HP
  if (!bypassDefense && currentTarget.charId === 'li' && finalDamage > 0) {
    const singleHitCap = Math.round(currentTarget.maxHp * 0.17);
    if (finalDamage > singleHitCap) {
      const capBlocked = finalDamage - singleHitCap;
      finalDamage = singleHitCap;
      currentTarget.stats = {
        ...currentTarget.stats,
        totalDamageBlocked: currentTarget.stats.totalDamageBlocked + capBlocked,
      };
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `流水銀刀上限 ${singleHitCap}`,
        tone: 'parry',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `${currentTarget.name} 觸發被動「流水銀刀」減傷上限，將此次單次傷害限制為 ${singleHitCap} 點（抵銷 ${capBlocked} 點）！`,
        currentTarget.side,
        targetId
      );
    }
  }

  // 4c. Manas「屏障」: 1 point of barrier absorbs 1 point of damage (FIFO by shortest remaining duration)
  let barrierAbsorbed = 0;
  if (
    !bypassDefense &&
    finalDamage > 0 &&
    currentTarget.timedModifiers.some((m) => m.type === 'barrier' && m.amount > 0)
  ) {
    const barrierOrder = currentTarget.timedModifiers
      .map((m, idx) => ({ m, idx }))
      .filter((entry) => entry.m.type === 'barrier' && entry.m.amount > 0)
      .sort((a, b) => a.m.roundsRemaining - b.m.roundsRemaining);
    const updatedMods = [...currentTarget.timedModifiers];
    let remainingDmg = finalDamage;
    for (const entry of barrierOrder) {
      if (remainingDmg <= 0) break;
      const curMod = updatedMods[entry.idx];
      const absorbed = Math.min(curMod.amount, remainingDmg);
      remainingDmg -= absorbed;
      barrierAbsorbed += absorbed;
      updatedMods[entry.idx] = { ...curMod, amount: curMod.amount - absorbed };
    }
    currentTarget.timedModifiers = updatedMods.filter(
      (m) => !(m.type === 'barrier' && m.amount <= 0)
    );
    finalDamage = remainingDmg;
    if (barrierAbsorbed > 0) {
      currentTarget.stats = {
        ...currentTarget.stats,
        totalDamageBlocked: currentTarget.stats.totalDamageBlocked + barrierAbsorbed,
      };
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: finalDamage === 0 ? `屏障完全抵擋 (${barrierAbsorbed})` : `屏障抵擋 ${barrierAbsorbed}`,
        tone: 'parry',
      });
      addLog(
        state.logs,
        state.round,
        'parry',
        `🛡️ ${currentTarget.name} 的【屏障】抵擋了 ${barrierAbsorbed} 點傷害（剩餘屏障 ${getTotalBarrier(currentTarget)} 點）！`,
        currentTarget.side,
        targetId
      );
    }
  }

  const isNitonaTarget = !currentTarget.isSummon && currentTarget.charId === 'nitona';
  const isTwinTarget = !currentTarget.isSummon && currentTarget.charId === 'vivian_anastasia';
  const nitonaFullyBarrierBlocked = isNitonaTarget && barrierAbsorbed > 0 && finalDamage === 0;
  const nitonaEnergyLoss = isNitonaTarget
    ? nitonaFullyBarrierBlocked
      ? 0
      : getNitonaEnergyLossFromDamage(finalDamage)
    : 0;

  const hpBefore = currentTarget.hp;
  const qualifiesForSummonOverflow =
    Boolean(currentTarget.isSummon) &&
    attacker.side !== currentTarget.side &&
    !params.isSharedDamage &&
    !params.isAoe &&
    (isDirectAttack || Boolean(params.allowSummonOverflow) || Boolean(params.isOverflowDamage));
  const overflowDamage = qualifiesForSummonOverflow ? Math.max(0, finalDamage - hpBefore) : 0;

  let twinGuardTriggered = false;
  let twinGuardVivLoss = 0;
  let twinGuardAnaLoss = 0;
  let twinVivianDiedNow = false;
  let twinAnastasiaDiedNow = false;
  let twinHitSister: 'vivian' | 'anastasia' | null = null;
  let effectiveDamageOnTarget = isNitonaTarget
    ? Math.min(hpBefore, nitonaEnergyLoss)
    : overflowDamage > 0
      ? Math.min(hpBefore, finalDamage)
      : finalDamage;
  let rawRemainingHp = hpBefore - (isNitonaTarget ? nitonaEnergyLoss : finalDamage);

  if (isTwinTarget) {
    const vivBefore = currentTarget.vivianHp ?? 0;
    const anaBefore = currentTarget.anastasiaHp ?? 0;
    const guardCharges = currentTarget.vaAnastasiaGuardCharges ?? 0;
    const activeSister = currentTarget.twinMode === 'anastasia' ? 'anastasia' : 'vivian';
    if (guardCharges > 0 && vivBefore > 0 && anaBefore > 0 && finalDamage > 0) {
      twinGuardTriggered = true;
      currentTarget.vaAnastasiaGuardCharges = Math.max(0, guardCharges - 1);
      if (currentTarget.vaAnastasiaGuardCharges === 0) {
        currentTarget.vaAnastasiaGuardRounds = 0;
      }
      const halfFloor = Math.floor(finalDamage / 2);
      const rem = finalDamage - halfFloor * 2;
      let vivShare = activeSister === 'vivian' ? halfFloor + rem : halfFloor;
      let anaShare = activeSister === 'anastasia' ? halfFloor + rem : halfFloor;
      if (vivShare > vivBefore) {
        const overflow = vivShare - vivBefore;
        vivShare = vivBefore;
        anaShare = Math.min(anaBefore, anaShare + overflow);
      } else if (anaShare > anaBefore) {
        const overflow = anaShare - anaBefore;
        anaShare = anaBefore;
        vivShare = Math.min(vivBefore, vivShare + overflow);
      }
      twinGuardVivLoss = Math.min(vivBefore, vivShare);
      twinGuardAnaLoss = Math.min(anaBefore, anaShare);
      currentTarget.vivianHp = Math.max(0, vivBefore - twinGuardVivLoss);
      currentTarget.anastasiaHp = Math.max(0, anaBefore - twinGuardAnaLoss);
      effectiveDamageOnTarget = twinGuardVivLoss + twinGuardAnaLoss;
      currentTarget.hp = currentTarget.vivianHp + currentTarget.anastasiaHp;
      rawRemainingHp = currentTarget.hp;
      if (currentTarget.vivianHp <= 0 && currentTarget.anastasiaHp > 0) {
        twinVivianDiedNow = true;
      }
      if (currentTarget.anastasiaHp <= 0 && currentTarget.vivianHp > 0) {
        twinAnastasiaDiedNow = true;
      }
    } else if (activeSister === 'anastasia' && anaBefore > 0) {
      twinHitSister = 'anastasia';
      const anaLoss = Math.min(anaBefore, finalDamage);
      currentTarget.anastasiaHp = Math.max(0, anaBefore - anaLoss);
      effectiveDamageOnTarget = anaLoss;
      currentTarget.hp = vivBefore + currentTarget.anastasiaHp;
      rawRemainingHp = currentTarget.hp;
      if (currentTarget.anastasiaHp <= 0 && vivBefore > 0) {
        twinAnastasiaDiedNow = true;
      }
    } else if (vivBefore > 0) {
      twinHitSister = 'vivian';
      const vivLoss = Math.min(vivBefore, finalDamage);
      currentTarget.vivianHp = Math.max(0, vivBefore - vivLoss);
      effectiveDamageOnTarget = vivLoss;
      currentTarget.hp = currentTarget.vivianHp + anaBefore;
      rawRemainingHp = currentTarget.hp;
      if (currentTarget.vivianHp <= 0 && anaBefore > 0) {
        twinVivianDiedNow = true;
      }
    } else {
      twinHitSister = 'anastasia';
      const anaLoss = Math.min(anaBefore, finalDamage);
      currentTarget.anastasiaHp = Math.max(0, anaBefore - anaLoss);
      effectiveDamageOnTarget = anaLoss;
      currentTarget.hp = currentTarget.anastasiaHp;
      rawRemainingHp = currentTarget.hp;
    }
  } else {
    currentTarget.hp = Math.max(0, Math.round(rawRemainingHp));
  }

  // Accumulate card damage taken for Karma「血債血償」
  if (
    activeCardKarmaTracker &&
    activeCardKarmaTracker.state === state &&
    effectiveDamageOnTarget > 0 &&
    attackerId !== targetId &&
    attacker.side !== currentTarget.side
  ) {
    activeCardKarmaTracker.cardDamageTakenByFighter[targetId] =
      (activeCardKarmaTracker.cardDamageTakenByFighter[targetId] ?? 0) + effectiveDamageOnTarget;
  }

  // 5. Record hit for 刃閃無涯 (if any)
  if (effectiveDamageOnTarget > 0 && currentTarget.bladeRecords.length > 0) {
    currentTarget.bladeRecords = currentTarget.bladeRecords.map((rec) => {
      if (rec.recordedHits.length < rec.maxHits) {
        return {
          ...rec,
          recordedHits: [...rec.recordedHits, effectiveDamageOnTarget],
        };
      }
      return rec;
    });
  }

  if (effectiveDamageOnTarget > 0) {
    currentTarget.stats = {
      ...currentTarget.stats,
      totalDamageTaken: (currentTarget.stats.totalDamageTaken ?? 0) + effectiveDamageOnTarget,
    };
  }
  setFighter(state, targetId, currentTarget);
  if (twinGuardTriggered) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: `異世庇佑 · 共擔 (V-${twinGuardVivLoss}/A-${twinGuardAnaLoss}，剩${currentTarget.vaAnastasiaGuardCharges ?? 0}次)`,
      tone: 'parry',
    });
    if (twinVivianDiedNow) {
      addLog(
        state.logs,
        state.round,
        'damage',
        `💔 ${currentTarget.name} 的「Vivian」生命已耗盡（剩餘 Anastasia ${currentTarget.anastasiaHp} 生命），Anastasia 現已可被直接傷害！`,
        currentTarget.side,
        targetId
      );
      handleVivianDeathSwitch(state, targetId, effects);
    }
  } else if (isTwinTarget && twinHitSister === 'vivian' && twinVivianDiedNow) {
    addLog(
      state.logs,
      state.round,
      'damage',
      `💔 ${currentTarget.name} 的「Vivian」生命已耗盡（剩餘 Anastasia ${currentTarget.anastasiaHp} 生命），Anastasia 現已可被直接傷害！`,
      currentTarget.side,
      targetId
    );
    handleVivianDeathSwitch(state, targetId, effects);
  }
  if (twinAnastasiaDiedNow) {
    handleAnastasiaDeathCleanup(state, targetId, effects);
  }
  if (consumedBoneArmor > 0 && currentTarget.charId === 'sotetsu' && isFighterAlive(getFighter(state, targetId))) {
    applySotetsuArmorLossHeal(state, targetId, consumedBoneArmor, effects);
  }

  // Update attacker's dealt damage stat & trigger「行軍」if active
  let freshAttacker = { ...getFighter(state, attackerId) };
  const dealtStatsAmount =
    isNitonaTarget && !nitonaFullyBarrierBlocked ? finalDamage : effectiveDamageOnTarget;
  const isReflectAttackLabel =
    label === '居合閃反彈' ||
    label === '心合反彈' ||
    label === '索命反彈' ||
    label === '電容反彈' ||
    label === '電容反彈＃＆＆' ||
    label === '百戰盔甲';
  freshAttacker.stats = {
    ...freshAttacker.stats,
    totalDamageDealt: freshAttacker.stats.totalDamageDealt + dealtStatsAmount,
    reflectDamageDealt:
      (freshAttacker.stats.reflectDamageDealt ?? 0) +
      (isReflectAttackLabel ? dealtStatsAmount : 0),
  };
  if (
    effectiveDamageOnTarget > 0 &&
    attackerId !== targetId &&
    isFighterAlive(freshAttacker) &&
    freshAttacker.marchStacks > 0
  ) {
    const boost = freshAttacker.marchStacks * 3;
    freshAttacker.marchStacks = 0;
    freshAttacker.timedModifiers = [
      ...freshAttacker.timedModifiers,
      {
        id: nextUid('march'),
        label: '行軍加速',
        type: 'speed_buff',
        amount: boost,
        roundsRemaining: 2,
      },
    ];
    freshAttacker = recalculateStats(freshAttacker, state.climate);
    effects.push({
      id: nextUid('fx'),
      fighterId: attackerId,
      side: freshAttacker.side,
      text: `行軍 速度+${boost}`,
      tone: 'speedUp',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `${freshAttacker.name} 觸發【行軍】，造成傷害後速度提升 ${boost}（目前 ${freshAttacker.speed}，持續 2 回合）！`,
      freshAttacker.side,
      attackerId
    );
  }
  setFighter(state, attackerId, freshAttacker);

  // Visual effect & sound
  if (isNitonaTarget && !nitonaFullyBarrierBlocked) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: `-${nitonaEnergyLoss}% 日光 (原傷${finalDamage})`,
      tone: effectiveIgnoreArmor ? 'trueDamage' : 'damage',
    });
    if (nitonaEnergyLoss >= 15 || finalDamage >= 100) soundFlags.heavy = true;
    else soundFlags.slash = true;
  } else if (effectiveDamageOnTarget > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: effectiveIgnoreArmor ? `-${effectiveDamageOnTarget} 破甲` : `-${effectiveDamageOnTarget}`,
      tone: effectiveIgnoreArmor ? 'trueDamage' : 'damage',
    });
    if (effectiveDamageOnTarget >= 100 || overflowDamage > 0) soundFlags.heavy = true;
    else soundFlags.slash = true;
  } else if (barrierAbsorbed === 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: '護甲完全抵擋',
      tone: 'parry',
    });
    soundFlags.parry = true;
  } else {
    soundFlags.parry = true;
  }

  if (shinaiTriggered) {
    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: currentTarget.side,
      text: `心合格檔！反彈 ${shinaiReflect}`,
      tone: 'parry',
    });
    soundFlags.parry = true;
    addLog(
      state.logs,
      state.round,
      'parry',
      `${currentTarget.name} 觸發被動「心合」！將 ${label} 傷害減半為 ${finalDamage}，並反彈 ${shinaiReflect} 點傷害給 ${freshAttacker.name}！`,
      currentTarget.side,
      targetId
    );
    if (
      shinaiReflect > 0 &&
      attackerId !== targetId &&
      isFighterAlive(getFighter(state, attackerId))
    ) {
      applyDamageInstance({
        state,
        attackerId: targetId,
        targetId: attackerId,
        rawDamage: shinaiReflect,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '心合反彈',
        effects,
        soundFlags,
      });
    }
  } else {
    const noteParts: string[] = [];
    if (bypassDefense) {
      noteParts.push('看破：無視護甲、屏障與減傷');
    } else if (!ignoreArmor && currentTarget.armor > 0) {
      const armorDrPct = Math.min(100, Math.round(currentTarget.armor * 0.7 * 10) / 10);
      noteParts.push(`護甲減傷 ${armorDrPct}%`);
    } else if (ignoreArmor) {
      noteParts.push('無視護甲');
    }
    if (overflowDamage > 0) {
      noteParts.push(`溢出 ${overflowDamage} 點`);
    }
    const armorNote = noteParts.length > 0 ? `（${noteParts.join(' · ')}）` : '';
    addLog(
      state.logs,
      state.round,
      'damage',
      isNitonaTarget && !nitonaFullyBarrierBlocked
        ? `${freshAttacker.name} 的 ${label} 對 ${currentTarget.name} 造成 ${finalDamage} 點傷害${armorNote}，依「曜日幽魂」扣減 ${nitonaEnergyLoss}% 日光能量（剩餘 ${currentTarget.hp}%）！`
        : `${freshAttacker.name} 的 ${label} 對 ${currentTarget.name} 造成 ${effectiveDamageOnTarget} 點傷害${armorNote}。`,
      freshAttacker.side,
      attackerId
    );
  }

  // 5b. Endarat in「無月暗夜」: heal HP equal to damage dealt to enemy
  if (
    effectiveDamageOnTarget > 0 &&
    attackerId !== targetId &&
    freshAttacker.charId === 'endarat' &&
    isFighterAlive(getFighter(state, attackerId)) &&
    isMoonlessNight(state.climate)
  ) {
    applyHealing(state, attackerId, effectiveDamageOnTarget, '無月暗夜嗜血', effects);
  }

  // 6. Endarat「索命」: reflect 65% of damage taken back to attacker for 2 rounds
  if (
    canTriggerReflect &&
    effectiveDamageOnTarget > 0 &&
    attackerId !== targetId &&
    currentTarget.timedModifiers.some((m) => m.type === 'claim_life')
  ) {
    const claimReflect = Math.round(effectiveDamageOnTarget * 0.65);
    if (claimReflect > 0 && isFighterAlive(getFighter(state, attackerId))) {
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `索命反彈 ${claimReflect}`,
        tone: 'parry',
      });
      soundFlags.parry = true;
      addLog(
        state.logs,
        state.round,
        'parry',
        `${currentTarget.name} 觸發【索命】，將受到傷害的 65%（${claimReflect} 點）反彈給 ${freshAttacker.name}！`,
        currentTarget.side,
        targetId
      );
      applyDamageInstance({
        state,
        attackerId: targetId,
        targetId: attackerId,
        rawDamage: claimReflect,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '索命反彈',
        effects,
        soundFlags,
      });
    }
  }

  // 6b. Daioshuke「#&&」&「洪流」: reflect 1/2 of damage taken back to attacker
  if (
    canTriggerReflect &&
    effectiveDamageOnTarget > 0 &&
    attackerId !== targetId &&
    ((currentTarget.daioshukeSignalFloodRounds ?? 0) > 0 ||
      currentTarget.timedModifiers.some((m) => m.type === 'daioshuke_reflect'))
  ) {
    const daiReflect = Math.round(effectiveDamageOnTarget * 0.5);
    if (daiReflect > 0 && isFighterAlive(getFighter(state, attackerId))) {
      effects.push({
        id: nextUid('fx'),
        fighterId: targetId,
        side: currentTarget.side,
        text: `電容反彈 ${daiReflect}`,
        tone: 'parry',
      });
      soundFlags.parry = true;
      addLog(
        state.logs,
        state.round,
        'parry',
        `⚡ ${currentTarget.name} 觸發電容反傷護盾，將受到傷害的 50%（${daiReflect} 點）反彈給 ${freshAttacker.name}！`,
        currentTarget.side,
        targetId
      );
      applyDamageInstance({
        state,
        attackerId: targetId,
        targetId: attackerId,
        rawDamage: daiReflect,
        ignoreArmor: false,
        canTriggerReflect: false,
        isDirectAttack: false,
        label: '電容反彈',
        effects,
        soundFlags,
      });
    }
  }

  // Check Endarat dismount, Ailan「死亡共鳴」pending revive, or Manas「森隱命息」revive if HP dropped <= 0
  if (rawRemainingHp <= 0) {
    finalizeFatalDropIfNeeded(state, targetId, wasAliveBefore, effects, soundFlags);
  }

  let overflowDealt = 0;
  if (overflowDamage > 0 && !checkWinner(state)) {
    const ownerId = currentTarget.summonOwnerId;
    const nextSummons = ownerId ? getOwnerLivingSummons(state, ownerId) : [];
    if (nextSummons.length > 0) {
      const nextSummon = nextSummons[0];
      addLog(
        state.logs,
        state.round,
        'action',
        `⚡ 【${currentTarget.name}】遭到擊毀，溢出的 ${overflowDamage} 點傷害由【${nextSummon.name}】接續承擔！`,
        currentTarget.side,
        nextSummon.id
      );
      overflowDealt = applyDamageInstance({
        state,
        attackerId,
        targetId: nextSummon.id,
        rawDamage: overflowDamage,
        ignoreArmor: params.ignoreArmor,
        canTriggerReflect: false,
        cannotBeDodged: true,
        isDirectAttack: false,
        isOverflowDamage: true,
        allowSummonOverflow: true,
        skipVanguardShare: true,
        label: `${label}·溢出傷害`,
        effects,
        soundFlags,
      });
    } else if (ownerId) {
      const owner = getFighter(state, ownerId);
      if (owner && isFighterTargetable(owner)) {
        addLog(
          state.logs,
          state.round,
          'action',
          `💥 場上已無召喚物護主，溢出的 ${overflowDamage} 點傷害由 ${owner.name} 接續承擔！`,
          owner.side,
          ownerId
        );
        overflowDealt = applyDamageInstance({
          state,
          attackerId,
          targetId: ownerId,
          rawDamage: overflowDamage,
          ignoreArmor: params.ignoreArmor,
          canTriggerReflect: false,
          cannotBeDodged: true,
          isDirectAttack: false,
          isOverflowDamage: true,
          skipVanguardShare: true,
          label: `${label}·溢出傷害`,
          effects,
          soundFlags,
        });
      }
    }
  }

  syncSelectedTargets(state);
  return effectiveDamageOnTarget + overflowDealt;
}

function applyDamageOnNegativeTarget(
  state: BattleState,
  attackerId: CombatantId,
  negTargetId: CombatantId,
  rawDamage: number,
  label: string,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): number {
  const attacker = getFighter(state, attackerId);
  const mirror = getNegativeFighter(state, negTargetId);
  if (!attacker || !mirror || !isNegativeCombatantSelectable(mirror)) return 0;

  let incoming = Math.max(1, Math.round(rawDamage));
  // Respect global Karma / Luo / Ailan attacker modifiers if active on Anastasia
  if (
    activeCardKarmaTracker &&
    activeCardKarmaTracker.state === state &&
    attackerId === activeCardKarmaTracker.actorId &&
    attacker.side !== mirror.side
  ) {
    if (activeCardKarmaTracker.startedWithKarmaAttackCurse) {
      incoming = Math.round(incoming * 0.8);
      activeCardKarmaTracker.consumedKarmaAttackCurse = true;
    }
    if (activeCardKarmaTracker.startedWithAilanDeathPriceAtkBoostPct > 0) {
      incoming = Math.round(incoming * (1 + activeCardKarmaTracker.startedWithAilanDeathPriceAtkBoostPct / 100));
      activeCardKarmaTracker.consumedAilanDeathPriceAtkBoost = true;
    }
    if (activeCardKarmaTracker.startedWithLuoDmgHalved) {
      incoming = Math.round(incoming * 0.5);
      activeCardKarmaTracker.consumedLuoDmgHalved = true;
    }
  }
  incoming = Math.max(1, Math.round(incoming));

  // Negative Battlefield never copies armor, barriers, passives, vanguard damage share, or weather effects
  const hpBefore = mirror.hp;
  const nextHp = Math.max(0, hpBefore - incoming);
  const updatedMirror: PlayerState = {
    ...mirror,
    hp: nextHp,
  };
  setNegativeFighter(state, negTargetId, updatedMirror);

  const freshAttacker = { ...getFighter(state, attackerId) };
  freshAttacker.stats = {
    ...freshAttacker.stats,
    totalDamageDealt: freshAttacker.stats.totalDamageDealt + Math.min(hpBefore, incoming),
  };
  setFighter(state, attackerId, freshAttacker);

  if (incoming >= 100) soundFlags.heavy = true;
  else soundFlags.slash = true;

  effects.push({
    id: nextUid('fx'),
    fighterId: negTargetId,
    side: mirror.side,
    text: `反世界 -${incoming}`,
    tone: 'trueDamage',
  });
  addLog(
    state.logs,
    state.round,
    'damage',
    `🌑 【反世界】${freshAttacker.name} 的 ${label} 貫穿鏡像（無視護甲、角色能力與先鋒分擔），對反世界「${mirror.name}」造成 ${incoming} 點傷害（反世界剩餘 ${nextHp}/${mirror.maxHp}）！`,
    freshAttacker.side,
    attackerId
  );
  syncSelectedTargets(state);
  return Math.min(hpBefore, incoming);
}

function syncNegativeBattlefieldAtRoundStart(
  state: BattleState,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): Set<CombatantId> {
  const preserveNegHpIds = new Set<CombatantId>();
  if (!state.negativeFighters || !hasLivingAnastasiaOnField(state)) {
    refreshNegativeBattlefieldMirrors(state);
    return preserveNegHpIds;
  }

  if (!isNegativeBattlefieldInteractionRound(state.round)) {
    addLog(
      state.logs,
      state.round,
      'system',
      `🌑 第 ${state.round} 回合：【反世界】每回合與主戰場交互一次，本回合維持鏡像狀態（下次交互：第 ${state.round + 1} 回合）。`
    );
    return preserveNegHpIds;
  }

  const sideHasLivingAnastasia = (s: PlayerSide) =>
    getTeamFighterIds(s, state.format).some((fid) => {
      const f = state.fighters[fid];
      return Boolean(f && !f.benched && f.charId === 'vivian_anastasia' && isFighterAlive(f) && (f.anastasiaHp ?? 0) > 0);
    });

  const sideHasVivianPlaying = (s: PlayerSide) =>
    getTeamFighterIds(s, state.format).some((fid) => {
      const f = state.fighters[fid];
      return Boolean(
        f &&
          !f.benched &&
          f.charId === 'vivian_anastasia' &&
          isFighterAlive(f) &&
          (f.anastasiaHp ?? 0) > 0 &&
          f.twinMode !== 'anastasia'
      );
    });

  const leftHasAna = sideHasLivingAnastasia('left');
  const rightHasAna = sideHasLivingAnastasia('right');
  const leftVivianPlaying = sideHasVivianPlaying('left');
  const rightVivianPlaying = sideHasVivianPlaying('right');

  const allMirrorPairs: Array<{ id: CombatantId; neg: PlayerState; main: PlayerState }> = [];
  for (const fid of getAllFighterIds(state.format)) {
    const neg = state.negativeFighters[fid];
    const main = state.fighters[fid];
    if (neg && main) allMirrorPairs.push({ id: fid, neg, main });
  }
  for (const [sid, neg] of Object.entries(state.negativeSummons ?? {})) {
    const main = state.summons?.[sid];
    if (neg && main) allMirrorPairs.push({ id: sid as CombatantId, neg, main });
  }

  for (const pair of allMirrorPairs) {
    const curMain = { ...getFighter(state, pair.id) };
    if (!curMain || curMain.benched) continue;
    const negHp = Math.max(0, Math.round(pair.neg.hp));
    const oppSide: PlayerSide = curMain.side === 'left' ? 'right' : 'left';
    const oppHasAna = oppSide === 'right' ? rightHasAna : leftHasAna;
    const oppVivianPlaying = oppSide === 'right' ? rightVivianPlaying : leftVivianPlaying;
    const allyHasAna = curMain.side === 'left' ? leftHasAna : rightHasAna;

    if (oppHasAna && negHp < curMain.hp && isFighterAlive(curMain)) {
      const diff = curMain.hp - negHp;
      if (oppVivianPlaying) {
        const recoverAmt = Math.max(1, Math.round(diff / 2));
        const nextNegHp = Math.min(curMain.hp, negHp + recoverAmt);
        const actualNegGain = Math.max(0, nextNegHp - negHp);
        setNegativeFighter(state, pair.id, { ...pair.neg, hp: nextNegHp });
        preserveNegHpIds.add(pair.id);
        effects.push({
          id: nextUid('fx'),
          fighterId: pair.id,
          side: curMain.side,
          text: `反世界恢復 +${actualNegGain}`,
          tone: 'heal',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🕊️ 回合開始【反世界同步】：當前為 Vivian 出牌，對手 ${curMain.name} 在主戰場生命高於反世界 ${diff} 點，反世界的該對手恢復差距的 50%（+${actualNegGain}，反世界現為 ${nextNegHp}/${pair.neg.maxHp}）！`,
          curMain.side,
          pair.id
        );
      } else {
        const wasAlive = isFighterAlive(curMain);
        if (curMain.charId === 'vivian_anastasia' && !curMain.isSummon) {
          let rem = diff;
          let viv = curMain.vivianHp ?? 0;
          let ana = curMain.anastasiaHp ?? 0;
          if (curMain.twinMode === 'anastasia') {
            const fromAna = Math.min(ana, rem);
            ana -= fromAna;
            rem -= fromAna;
            if (rem > 0) {
              const fromViv = Math.min(viv, rem);
              viv -= fromViv;
            }
          } else {
            const fromViv = Math.min(viv, rem);
            viv -= fromViv;
            rem -= fromViv;
            if (rem > 0) {
              const fromAna = Math.min(ana, rem);
              ana -= fromAna;
            }
          }
          curMain.vivianHp = viv;
          curMain.anastasiaHp = ana;
          curMain.hp = viv + ana;
        } else {
          curMain.hp = negHp;
        }
        if (diff > 0) {
          curMain.stats = {
            ...curMain.stats,
            totalDamageTaken: (curMain.stats.totalDamageTaken ?? 0) + diff,
          };
        }
        setFighter(state, pair.id, curMain);
        effects.push({
          id: nextUid('fx'),
          fighterId: pair.id,
          side: curMain.side,
          text: `反世界同步 ${curMain.hp}`,
          tone: 'trueDamage',
        });
        addLog(
          state.logs,
          state.round,
          'damage',
          `🌑 回合開始【反世界同步】：對手 ${curMain.name} 在反世界生命較低，主戰場血量已同步下修為 ${curMain.hp}（-${diff}）！`,
          curMain.side,
          pair.id
        );
        if (curMain.hp <= 0) {
          finalizeFatalDropIfNeeded(state, pair.id, wasAlive, effects, soundFlags);
        } else if (curMain.charId === 'vivian_anastasia' && (curMain.anastasiaHp ?? 0) <= 0) {
          handleAnastasiaDeathCleanup(state, pair.id, effects);
        } else if (curMain.charId === 'vivian_anastasia' && (curMain.vivianHp ?? 0) <= 0 && (curMain.anastasiaHp ?? 0) > 0) {
          handleVivianDeathSwitch(state, pair.id, effects);
        }
      }
    } else if (allyHasAna && isFighterAlive(curMain) && negHp > curMain.hp) {
      const diff = negHp - curMain.hp;
      const recoverAmt = Math.max(1, Math.round(diff / 2));
      const hpBefore = curMain.hp;
      if (curMain.charId === 'vivian_anastasia' && !curMain.isSummon) {
        let rem = recoverAmt;
        let viv = curMain.vivianHp ?? 0;
        let ana = curMain.anastasiaHp ?? 0;
        const addViv = viv > 0 ? Math.min(rem, Math.max(0, 450 - viv)) : 0;
        viv += addViv;
        rem -= addViv;
        if (rem > 0 && ana > 0) {
          const addAna = Math.min(rem, Math.max(0, 450 - ana));
          ana += addAna;
        }
        curMain.vivianHp = viv;
        curMain.anastasiaHp = ana;
        curMain.hp = viv + ana;
      } else {
        curMain.hp = Math.min(curMain.maxHp, curMain.hp + recoverAmt);
      }
      const actualGain = Math.max(0, curMain.hp - hpBefore);
      setFighter(state, pair.id, curMain);
      effects.push({
        id: nextUid('fx'),
        fighterId: pair.id,
        side: curMain.side,
        text: `反世界半差回復 +${actualGain}`,
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🕊️ 回合開始【反世界同步】：己方 ${curMain.name} 在反世界生命高於主戰場 ${diff} 點，主戰場於本回合恢復該差距的 50%（+${actualGain}，現為 ${curMain.hp}）！`,
        curMain.side,
        pair.id
      );
    }
  }
  return preserveNegHpIds;
}

export function checkWinner(state: BattleState): PlayerSide | 'DRAW' | null {
  for (const id of getAllFighterIds(state.format)) {
    const f = state.fighters[id];
    if (
      f &&
      !f.benched &&
      !f.isSummon &&
      !f.isNegativeMirror &&
      f.charId === 'author' &&
      canFighterTriggerPassive(f) &&
      (f.authorMood ?? 0) >= 100
    ) {
      return f.side;
    }
  }
  const leftAlive = getTeamFighterIds('left', state.format).some((id) =>
    isFighterAlive(state.fighters[id])
  );
  const rightAlive = getTeamFighterIds('right', state.format).some((id) =>
    isFighterAlive(state.fighters[id])
  );
  if (!leftAlive && !rightAlive) {
    return 'DRAW';
  }
  if (!leftAlive) return 'right';
  if (!rightAlive) return 'left';
  return null;
}

function adjustAuthorMood(
  state: BattleState,
  fighterId: CombatantId,
  delta: number,
  sourceLabel: string,
  effects: FloatingEffect[]
): number {
  const cur = getFighter(state, fighterId);
  if (!cur || cur.isSummon || cur.isNegativeMirror || cur.charId !== 'author' || !canFighterTriggerPassive(cur)) {
    return 0;
  }
  const prevMood = Math.max(0, Math.min(100, cur.authorMood ?? 0));
  const nextMood = Math.max(0, Math.min(100, prevMood + delta));
  const actualDelta = nextMood - prevMood;
  setFighter(state, fighterId, {
    ...cur,
    authorMood: nextMood,
  });

  if (delta > 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: cur.side,
      text: `好心情 +${actualDelta > 0 ? actualDelta : delta}% (${nextMood}%)`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `✨ ${cur.name} 發動【${sourceLabel}】成功！好心情 +${actualDelta > 0 ? actualDelta : delta}%（目前 ${nextMood}% / 100%）！`,
      cur.side,
      fighterId
    );
  } else if (delta < 0) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side: cur.side,
      text: actualDelta < 0 ? `${sourceLabel} · 好心情 ${actualDelta}%` : `${sourceLabel} · 好心情 0%`,
      tone: 'debuff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      actualDelta < 0
        ? `🌧️ 受【${sourceLabel}】氣候影響，${cur.name} 損失 ${Math.abs(actualDelta)}% 好心情（目前 ${nextMood}% / 100%）！`
        : `🌧️ 受【${sourceLabel}】氣候影響，${cur.name} 的好心情維持於 0%（無法再降低）。`,
      cur.side,
      fighterId
    );
  }

  if (nextMood >= 100) {
    state.winner = cur.side;
    addLog(
      state.logs,
      state.round,
      'ko',
      `👑 【作者說的算】${cur.name} 的「好心情」達到 100%，直接獲得該場遊戲的勝利！`,
      cur.side,
      fighterId
    );
  }
  return nextMood;
}

function captureLivingSpeeds(state: BattleState): Partial<Record<string, number>> {
  const snap: Partial<Record<string, number>> = {};
  for (const c of getAllLivingCombatants(state)) {
    snap[c.id] = c.speed;
  }
  return snap;
}

function emitSpeedDeltaEffects(
  state: BattleState,
  beforeSpeeds: Partial<Record<string, number>>,
  effects: FloatingEffect[],
  startIndex = 0
) {
  for (const f of getAllLivingCombatants(state)) {
    const prev = beforeSpeeds[f.id];
    if (prev === undefined) continue;
    const delta = Math.round((f.speed - prev) * 100) / 100;
    if (delta === 0) continue;
    const targetTone = delta > 0 ? 'speedUp' : 'speedDown';
    const alreadyEmitted = effects
      .slice(startIndex)
      .some((e) => e.fighterId === f.id && e.tone === targetTone);
    if (!alreadyEmitted) {
      effects.push({
        id: nextUid('fx'),
        fighterId: f.id,
        side: f.side,
        text: delta > 0 ? `速度 +${delta}` : `速度 ${delta}`,
        tone: targetTone,
      });
    }
  }
}

function advanceRound(
  state: BattleState,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
) {
  const activeIds = getAllFighterIds(state.format);

  // End of current round: bleed DoTs on all living combatants
  getAllLivingCombatants(state).forEach((p) => {
    if (!isFighterTargetable(p) || p.bleedStacks <= 0) return;
    const enemySide = getEnemySide(p.side);
    const enemyAttacker =
      getLivingTeamFighters(state, enemySide)[0]?.id ?? getTeamFighterIds(enemySide, state.format)[0];
    const bleedDmg = Math.round(p.bleedStacks * 4);
    applyDamageInstance({
      state,
      attackerId: enemyAttacker,
      targetId: p.id,
      rawDamage: bleedDmg,
      ignoreArmor: true,
      canTriggerReflect: false,
      isDirectAttack: false,
      label: `流血 (${p.bleedStacks}層)`,
      effects,
      soundFlags,
    });
  });

  const endCheck = checkWinner(state);
  if (endCheck) {
    state.winner = endCheck;
    return;
  }

  // Transition to next round
  state.round += 1;
  state.moonlessPassCount = 0;
  state.karmaInterruptQueue = [];
  state.interruptedTurnContext = null;
  const prevClimate = { ...state.climate };
  const climateAdvance = advanceClimateForRound(prevClimate, state.round, state.climateProfile);
  state.climate = climateAdvance.nextClimate;

  if (climateAdvance.changed) {
    const chaosPrefix =
      climateAdvance.nextClimate.isChaos && !prevClimate.isChaos ? '【晝夜紊亂】開啟！' : '';
    addLog(
      state.logs,
      state.round,
      'system',
      `${chaosPrefix}場景氣候變換為【${getClimateHeadline(climateAdvance.nextClimate)}】！`
    );
  }

  state.shulkActiveVisions = state.shulkActiveVisions
    .map((v) => ({
      ...v,
      roundsRemaining: v.roundsRemaining - 1,
      triggeredThisRound: false,
    }))
    .filter(
      (v) =>
        v.roundsRemaining > 0 &&
        isFighterAlive(getFighter(state, v.shulkId)) &&
        isFighterAlive(getFighter(state, v.targetId))
    );
  state.shulkVisionPendingQueue = [];

  const pendingHundredBattles: Array<{ fid: FighterId; amount: number }> = [];
  const liHealBoostPctForRound = new Map<FighterId, number>();
  const manasVitalityFightersForRound = new Map<FighterId, CombatantId | undefined>();
  const speedsBeforeRound = captureLivingSpeeds(state);
  const roundFxStartIdx = effects.length;

  activeIds.forEach((fid) => {
    let p = { ...getFighter(state, fid) };
    if (!isFighterTargetable(p)) return;

    const vitMod = p.timedModifiers.find((m) => m.type === 'manas_vitality');
    if (vitMod) {
      manasVitalityFightersForRound.set(fid, vitMod.sourceId);
    }

    if (p.charId === 'li') {
      const boostPct = p.timedModifiers
        .filter((m) => m.type === 'li_heal_boost')
        .reduce((sum, m) => sum + m.amount, 0);
      if (boostPct > 0) {
        liHealBoostPctForRound.set(fid, boostPct);
      }
    }

    if (p.charId === 'sotetsu' && p.sotetsuHealRecorded > 0 && state.difficulty !== 'simple') {
      pendingHundredBattles.push({ fid, amount: Math.min(150, p.sotetsuHealRecorded) });
    }
    p.sotetsuHealRecorded = 0;

    // Clear unconsumed stun skips, round-bound Moon Prayer, Nitona round flags & Celesa/Ine/Luoluowei turn flags from previous round
    p.stunSkipActions = 0;
    p.lushadelaPrayerActive = false;
    p.nitonaSunBlessingActive = false;
    p.nitonaTombAppliedThisRound = false;
    p.hand = p.hand.map((c) => {
      if (!c.pyramidSealedRounds || c.pyramidSealedRounds <= 1) {
        const { pyramidSealedRounds: _cleared, ...rest } = c;
        return rest;
      }
      return { ...c, pyramidSealedRounds: c.pyramidSealedRounds - 1 };
    });
    p.deck = p.deck.map((c) => {
      if (!c.pyramidSealedRounds) return c;
      const { pyramidSealedRounds: _cleared, ...rest } = c;
      return rest;
    });
    if (p.twinInactiveHand) {
      p.twinInactiveHand = p.twinInactiveHand.map((c) => {
        if (!c.pyramidSealedRounds || c.pyramidSealedRounds <= 1) {
          const { pyramidSealedRounds: _cleared, ...rest } = c;
          return rest;
        }
        return { ...c, pyramidSealedRounds: c.pyramidSealedRounds - 1 };
      });
    }
    if (p.twinInactiveDeck) {
      p.twinInactiveDeck = p.twinInactiveDeck.map((c) => {
        if (!c.pyramidSealedRounds) return c;
        const { pyramidSealedRounds: _cleared, ...rest } = c;
        return rest;
      });
    }
    p.celesaBonusActionUsedThisTurn = false;
    p.daioshukeBonusActionActiveThisTurn = false;
    p.daioshukeFloodBonusUsedThisTurn = false;
    p.ineFreeDiscardUsedThisAction = false;
    p.luoFreeDiscardUsedThisAction = false;
    p.luoFreeSwapActive = p.luoFreeSwapPending && state.format === '2v2';
    p.luoFreeSwapPending = false;
    p.daioshukeFreeSwapActive = Boolean(p.daioshukeFreeSwapPending) && state.format === '2v2';
    p.daioshukeFreeSwapPending = false;
    if (p.ineMeteorRounds > 0) {
      p.ineMeteorRounds = Math.max(0, p.ineMeteorRounds - 1);
    }
    if ((p.daioshukeSignalFloodRounds ?? 0) > 0) {
      p.daioshukeSignalFloodRounds = Math.max(0, (p.daioshukeSignalFloodRounds ?? 0) - 1);
    }
    if ((p.vaAnastasiaGuardRounds ?? 0) > 0) {
      p.vaAnastasiaGuardRounds = Math.max(0, (p.vaAnastasiaGuardRounds ?? 0) - 1);
      if (p.vaAnastasiaGuardRounds === 0 && (p.vaAnastasiaGuardCharges ?? 0) > 0) {
        p.vaAnastasiaGuardCharges = 0;
        addLog(
          state.logs,
          state.round,
          'buff',
          `⏳ ${p.name} 的【異世庇佑】已滿 2 回合，護佑效果消散。`,
          p.side,
          fid
        );
      }
    }

    // Activate Shulk next-round Monado Arts
    p.shulkDoubleSpeedActive = p.shulkPendingDoubleSpeed;
    p.shulkPendingDoubleSpeed = false;
    p.shulkFreeSwapActive = p.shulkPendingFreeSwap && state.format === '2v2';
    p.shulkJumpDodgeCharges = p.shulkPendingFreeSwap && state.format === '1v1' ? 2 : 0;
    p.shulkPendingFreeSwap = false;
    p.shulkShieldCharges = p.shulkPendingShield ? 3 : 0;
    p.shulkPendingShield = false;
    p.shulkSlashBoostActive = p.shulkPendingSlashBoost;
    p.shulkPendingSlashBoost = false;
    p.shulkStunCharges = p.shulkPendingStun ? 1 : 0;
    p.shulkPendingStun = false;

    const armorBeforeExpire = p.armor;

    // Tick down existing timed modifiers
    p.timedModifiers = p.timedModifiers
      .map((m) => ({ ...m, roundsRemaining: m.roundsRemaining - 1 }))
      .filter((m) => m.roundsRemaining > 0);

    // Tick down Luoluowei「盲人指物」dealt-damage halving timers (expires after 2 rounds)
    const prevLuoStacks = p.luoNextDmgHalvedStacks ?? 0;
    if (prevLuoStacks > 0 || (p.luoDmgHalvedTimers?.length ?? 0) > 0) {
      const curLuoTimers =
        p.luoDmgHalvedTimers && p.luoDmgHalvedTimers.length > 0
          ? p.luoDmgHalvedTimers
          : Array.from({ length: prevLuoStacks }, () => 2);
      const nextLuoTimers = curLuoTimers.map((r) => r - 1).filter((r) => r > 0);
      p.luoDmgHalvedTimers = nextLuoTimers;
      p.luoNextDmgHalvedStacks = nextLuoTimers.length;
      if (prevLuoStacks > 0 && nextLuoTimers.length === 0) {
        addLog(
          state.logs,
          state.round,
          'buff',
          `⏳ ${p.name} 身上的【盲人指物】減少攻擊效果已滿兩回合消散。`,
          p.side,
          fid
        );
      }
    }

    // Measure expired armor against previous climate's base armor for Sotetsu's armor-loss passive
    const afterExpireCheck = recalculateStats(p, prevClimate);
    const expiredArmorLoss = Math.max(0, armorBeforeExpire - afterExpireCheck.armor);

    // Restore Sotetsu's base 12 armor every round
    p.baseArmorClearedThisRound = false;

    // Activate pending next-round speed buffs (expire after 2 rounds)
    if (p.pendingSpeedBuffs.length > 0) {
      const totalBoost = p.pendingSpeedBuffs.reduce((s, b) => s + b.amount, 0);
      for (const buff of p.pendingSpeedBuffs) {
        p.timedModifiers.push({
          id: nextUid('spd'),
          label: buff.label,
          type: 'speed_buff',
          amount: buff.amount,
          roundsRemaining: 2,
        });
      }
      p.pendingSpeedBuffs = [];
      p = recalculateStats(p, state.climate);
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: `速度 +${totalBoost}`,
        tone: 'speedUp',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${p.name} 速度提升生效（+${totalBoost}，持續 2 回合），目前速度為 ${p.speed}。`,
        p.side,
        fid
      );
    }

    // Reset once-per-round shadow passive
    p.shadowPassiveUsedThisRound = false;

    // Yuyuchen: gain 2 stacks of「輪轉時空」whenever Day-type and Night-type climates alternate
    if (p.charId === 'yuyuchen' && climateAdvance.dayNightAlternated) {
      p.timeRotationStacks += 2;
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: `晝夜交替 · 輪轉時空+2`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${p.name} 感應晝夜交替，獲得 2 層「輪轉時空」（目前 ${p.timeRotationStacks} 層）！`,
        p.side,
        fid
      );
    }

    p = recalculateStats(p, state.climate);
    setFighter(state, fid, p);

    // Log Roencest Arts activation for the new round
    const activatedArts: string[] = [];
    if (p.shulkDoubleSpeedActive) {
      activatedArts.push(`突（速度翻倍為 ${p.speed}）`);
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: `突 · 速度翻倍 ${p.speed}`,
        tone: 'speedUp',
      });
    }
    if (p.shulkFreeSwapActive || p.shulkJumpDodgeCharges > 0) {
      activatedArts.push(
        state.format === '1v1'
          ? '襲（前2次受擊各有 30% 機率閃避）'
          : '襲（本回合換位不耗次數）'
      );
    }
    if (p.shulkShieldCharges > 0) activatedArts.push('守（前3次受傷-65%）');
    if (p.shulkSlashBoostActive) activatedArts.push('殺（制裁+35%傷）');
    if (p.shulkStunCharges > 0) activatedArts.push('鎮（制裁暈眩限1次）');
    if (activatedArts.length > 0) {
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${p.name} 本回合啟動秘式：${activatedArts.join('、')}！`,
        p.side,
        fid
      );
    }
    if (p.luoFreeSwapActive) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: '心如明鏡 · 本回免費換位',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔮 ${p.name} 本回合啟動【心如明鏡】：可不消耗出牌次數任意交換自身前鋒與副將！`,
        p.side,
        fid
      );
    }
    if (p.daioshukeFreeSwapActive) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: '＆＊＃ · 本回無限換位',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔄 ${p.name} 本回合啟動【＆＊＃】：可不消耗出牌次數無限制調換己方前鋒與副將！`,
        p.side,
        fid
      );
    }

    // Sotetsu「重鎧」: heal 1/100 missing HP per 2 armor lost when armor buffs expire
    if (p.charId === 'sotetsu' && expiredArmorLoss > 0) {
      applySotetsuArmorLossHeal(state, fid, expiredArmorLoss, effects);
    }
  });

  // Daioshuke: automatically fill 1 '!' capacitor symbol when Day/Night alternates
  if (climateAdvance.dayNightAlternated) {
    const daiIds = getTeamFighterIds('left', state.format)
      .concat(getTeamFighterIds('right', state.format))
      .filter((fid) => {
        const d = getFighter(state, fid);
        return Boolean(d && !d.isSummon && d.charId === 'daioshuke' && canFighterTriggerPassive(d));
      });
    for (const did of daiIds) {
      const dCur = getFighter(state, did);
      if (!canFighterTriggerPassive(dCur)) continue;
      effects.push({
        id: nextUid('fx'),
        fighterId: did,
        side: dCur.side,
        text: '晝夜切換 · 電容填入「！」',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚡ ${dCur.name} 感應晝夜切換，電容空位自動填入 1 層「！」！`,
        dCur.side,
        did
      );
      insertDaioshukeCapacitorSymbol(state, did, '!', effects, soundFlags);
    }
  }

  emitSpeedDeltaEffects(state, speedsBeforeRound, effects, roundFxStartIdx);

  // Start of new round: Sotetsu「百戰盔甲」deals previous round's accumulated healing to highest-HP enemy
  for (const entry of pendingHundredBattles) {
    if (checkWinner(state)) break;
    const sot = getFighter(state, entry.fid);
    if (!canFighterTriggerPassive(sot) || entry.amount <= 0) continue;
    const livingEnemies = getTargetableTeamFighters(state, getEnemySide(sot.side));
    if (livingEnemies.length === 0) continue;
    const highestHpEnemy = [...livingEnemies].sort((a, b) =>
      b.hp !== a.hp ? b.hp - a.hp : a.slot - b.slot
    )[0];
    effects.push({
      id: nextUid('fx'),
      fighterId: entry.fid,
      side: sot.side,
      text: `百戰盔甲 ${entry.amount}`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'action',
      `🛡️ ${sot.name} 發動能力【百戰盔甲】，將上回合累計回復的 ${entry.amount} 點生命轉化為反擊，襲向生命最高的 ${highestHpEnemy.name}！`,
      sot.side,
      entry.fid
    );
    applyDamageInstance({
      state,
      attackerId: entry.fid,
      targetId: highestHpEnemy.id,
      rawDamage: entry.amount,
      ignoreArmor: false,
      canTriggerReflect: false,
      isDirectAttack: false,
      label: '百戰盔甲',
      effects,
      soundFlags,
    });
  }

  const hundredBattlesCheck = checkWinner(state);
  if (hundredBattlesCheck) {
    state.winner = hundredBattlesCheck;
    return;
  }

  // Start of new round: Endarat「踐踏」on Knight stance
  applyRoundStartTrample(state, effects, soundFlags);

  const trampleCheck = checkWinner(state);
  if (trampleCheck) {
    state.winner = trampleCheck;
    return;
  }

  // Start of new round: Negative Battlefield <-> Main Battlefield HP sync
  const preserveNegHpIds = syncNegativeBattlefieldAtRoundStart(state, effects, soundFlags);
  const negSyncCheck = checkWinner(state);
  if (negSyncCheck) {
    state.winner = negSyncCheck;
    return;
  }

  // Start of new round: tick summon lifetimes, activate newly summoned units, and tick timedModifiers on living summons
  for (const sid of Object.keys(state.summons ?? {}) as CombatantId[]) {
    let s = { ...getFighter(state, sid) };
    if (!s || !isFighterAlive(s)) {
      removeSummonFromState(state, sid);
      continue;
    }
    s.stunSkipActions = 0;
    s.timedModifiers = s.timedModifiers
      .map((m) => ({ ...m, roundsRemaining: m.roundsRemaining - 1 }))
      .filter((m) => m.roundsRemaining > 0);
    if ((s.luoNextDmgHalvedStacks ?? 0) > 0 || (s.luoDmgHalvedTimers?.length ?? 0) > 0) {
      const curLuoTimers =
        s.luoDmgHalvedTimers && s.luoDmgHalvedTimers.length > 0
          ? s.luoDmgHalvedTimers
          : Array.from({ length: s.luoNextDmgHalvedStacks ?? 0 }, () => 2);
      const nextLuoTimers = curLuoTimers.map((r) => r - 1).filter((r) => r > 0);
      s.luoDmgHalvedTimers = nextLuoTimers;
      s.luoNextDmgHalvedStacks = nextLuoTimers.length;
    }
    if (s.summonPendingActivation) {
      s.summonPendingActivation = false;
      s = recalculateStats(s, state.climate);
      setFighter(state, sid, s);
      effects.push({
        id: nextUid('fx'),
        fighterId: sid,
        side: s.side,
        text: `${s.name} 啟動就緒！`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚙️ 召喚物【${s.name}】完成部署啟動，自本回合起開始參與行動！`,
        s.side,
        sid
      );
    } else if (s.summonRoundsRemaining !== null && s.summonRoundsRemaining !== undefined) {
      s.summonRoundsRemaining -= 1;
      if (s.summonRoundsRemaining <= 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId: sid,
          side: s.side,
          text: `${s.name} 時限結束`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `⚙️ 召喚物【${s.name}】存續回合結束，自行撤離戰場。`,
          s.side,
          sid
        );
        removeSummonFromState(state, sid);
      } else {
        setFighter(state, sid, recalculateStats(s, state.climate));
      }
    } else {
      setFighter(state, sid, recalculateStats(s, state.climate));
    }
  }

  // Start of new round: Poison DoT on living combatants
  getAllLivingCombatants(state).forEach((p) => {
    if (!isFighterTargetable(p) || p.poisonStacks <= 0) return;
    const enemySide = getEnemySide(p.side);
    const enemyAttacker =
      getLivingTeamFighters(state, enemySide)[0]?.id ?? getTeamFighterIds(enemySide, state.format)[0];
    const poisonDmg = Math.round(p.poisonStacks * 5);
    applyDamageInstance({
      state,
      attackerId: enemyAttacker,
      targetId: p.id,
      rawDamage: poisonDmg,
      ignoreArmor: true,
      canTriggerReflect: false,
      isDirectAttack: false,
      label: `劇毒 (${p.poisonStacks}層)`,
      effects,
      soundFlags,
    });
  });

  const poisonCheck = checkWinner(state);
  if (poisonCheck) {
    state.winner = poisonCheck;
    return;
  }

  // Round 31+: Permanent「流星雨」deals escalating max-HP true damage (10% at R31, +20% per round thereafter) ignoring armor, barriers, and all DR
  if (state.round > 30 && state.climate.meteorShower) {
    const meteorRatio = getMeteorShowerDamageRatio(state.round);
    const meteorPctText = `${Number((meteorRatio * 100).toFixed(1))}%`;
    addLog(
      state.logs,
      state.round,
      'damage',
      `🌠 第 ${state.round} 回合「流星雨」降臨！對場上所有存活角色造成 ${meteorPctText} 最大生命值的真實傷害（無視護甲、屏障與任何減傷）！`
    );
    getAllLivingCombatants(state).forEach((f) => {
      if (!isFighterTargetable(f)) return;
      const meteorDmg = Math.max(1, Math.round(f.maxHp * meteorRatio));
      applyDamageInstance({
        state,
        attackerId: f.id,
        targetId: f.id,
        rawDamage: meteorDmg,
        ignoreArmor: true,
        bypassAllDefense: true,
        bypassCelesaSummonAbsorb: true,
        canTriggerReflect: false,
        cannotBeDodged: true,
        skipVanguardShare: true,
        isDirectAttack: false,
        label: `流星雨 (${meteorPctText})`,
        effects,
        soundFlags,
      });
    });
    const meteorCheck = checkWinner(state);
    if (meteorCheck) {
      state.winner = meteorCheck;
      return;
    }
  }

  // Climate round-start global & character healing effects
  if (isRainClimate(state.climate)) {
    const rainName = getRainLabel(state.climate) ?? '降雨';
    getAllLivingCombatants(state).forEach((f) => {
      if (!isFighterTargetable(f)) return;
      addWetToFighter(
        state,
        f.id,
        1,
        isStormClimate(state.climate) ? '暴風雨潮濕' : '降雨潮濕',
        2,
        effects,
        { emitFx: true, fxText: `${rainName} · 潮濕+1`, triggerEyeForEye: !f.isSummon }
      );
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `場景氣候【${rainName}】降臨，場上所有存活角色皆獲得 1 層「潮濕」（持續 2 回合）！`
    );

    // Manas passive「森隱命息」: decrement rain recharge counter on every Rain-type climate (Normal mode only)
    if (state.difficulty !== 'simple') {
      activeIds.forEach((fid) => {
        const m = getFighter(state, fid);
        if (!canFighterTriggerPassive(m) || m.charId !== 'manas' || m.manasReviveRainCooldown <= 0) return;
        const nextCd = Math.max(0, m.manasReviveRainCooldown - 1);
        setFighter(state, fid, { ...m, manasReviveRainCooldown: nextCd });
        effects.push({
          id: nextUid('fx'),
          fighterId: fid,
          side: m.side,
          text: nextCd === 0 ? '森隱命息 · 復活就緒！' : `森隱命息 · 降雨充能(${5 - nextCd}/5)`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          nextCd === 0
            ? `🌿 ${m.name} 沐浴【${rainName}】，被動「森隱命息」已歷經 5 次降雨，復活效果重新就緒！`
            : `🌿 ${m.name} 感應【${rainName}】滋養，「森隱命息」復活冷卻推進（尚需 ${nextCd} 次降雨氣候）。`,
          m.side,
          fid
        );
      });
    }

    // Celesa Rain-type climate check: 1/5 chance at round start to lose 1 random living summon
    activeIds.forEach((fid) => {
      const cel = getFighter(state, fid);
      if (!canFighterTriggerPassive(cel) || cel.charId !== 'celesa' || cel.isSummon) return;
      const livingSummons = getOwnerLivingSummons(state, fid);
      if (livingSummons.length > 0 && Math.random() < 0.2) {
        const victim = livingSummons[Math.floor(Math.random() * livingSummons.length)];
        effects.push({
          id: nextUid('fx'),
          fighterId: victim.id,
          side: victim.side,
          text: `${rainName}侵蝕 · 損毀！`,
          tone: 'damage',
        });
        addLog(
          state.logs,
          state.round,
          'ko',
          `🌧️ 受【${rainName}】氣候影響，${cel.name} 的召喚物【${victim.name}】故障損毀！`,
          cel.side,
          fid
        );
        removeSummonFromState(state, victim.id);
      }
    });
    // Daioshuke Rain-type climate check: lose 1 symbol from capacitor slots (right to left)
    activeIds.forEach((fid) => {
      const dai = getFighter(state, fid);
      if (!canFighterTriggerPassive(dai) || dai.charId !== 'daioshuke' || dai.isSummon) return;
      const slots = dai.capacitorSlots ?? [];
      if (slots.length === 0) return;
      const nextSlots = [...slots];
      const lost = nextSlots.pop()!;
      setFighter(state, fid, { ...dai, capacitorSlots: nextSlots });
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: dai.side,
        text: `${rainName} · 失去電容「${lost}」`,
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        `🌧️ 受【${rainName}】氣候影響，${dai.name} 由右往左失去 1 個電容空位符號「${lost}」（剩餘：【${nextSlots.length > 0 ? nextSlots.join(' ') : '空'}】）！`,
        dai.side,
        fid
      );
    });
    // Author Rain-type climate check: lose 2% 好心情 at round start
    activeIds.forEach((fid) => {
      const auth = getFighter(state, fid);
      if (!canFighterTriggerPassive(auth) || auth.charId !== 'author' || auth.isSummon) return;
      adjustAuthorMood(state, fid, -2, rainName, effects);
    });
    syncSelectedTargets(state);
  }

  // Start of new round: Manas「舉步白花」生機 HoT (recover 6/100 missing HP per round for 2 rounds; full HP converts 1/2 to barrier)
  manasVitalityFightersForRound.forEach((sourceId, fid) => {
    const f = getFighter(state, fid);
    if (!isFighterTargetable(f)) return;
    const isFullHp = f.hp >= f.maxHp;
    const missingHp = Math.max(0, f.maxHp - f.hp);
    const healAmt = isFullHp ? Math.round(f.maxHp * 0.06) : Math.round(missingHp * 0.06);
    if (healAmt > 0) {
      applyHealing(state, fid, healAmt, '生機', effects, false, true, sourceId);
    }
  });

  // Kagetsuki: when「無月暗夜」ends, recover 35/100 missing HP
  if (climateAdvance.moonlessEnded) {
    activeIds.forEach((fid) => {
      const kag = getFighter(state, fid);
      if (!canFighterTriggerPassive(kag) || kag.charId !== 'kagetsuki') return;
      const missingHp = Math.max(0, kag.maxHp - kag.hp);
      const healAmt = Math.round(missingHp * 0.35);
      if (healAmt > 0) {
        applyHealing(state, fid, healAmt, '無月暗夜結束回復', effects);
      }
    });
  }

  // Calaway: in「黑夜」type climate, recover 3/100 missing HP each round
  // Ailan: every 3「黑夜」type climates, gain +1 revive count
  if (isNightClimate(state.climate)) {
    activeIds.forEach((fid) => {
      const f = getFighter(state, fid);
      if (!canFighterTriggerPassive(f)) return;
      if (f.charId === 'calaway') {
        const missingHp = Math.max(0, f.maxHp - f.hp);
        const healAmt = Math.round(missingHp * 0.03);
        if (healAmt > 0) {
          applyHealing(state, fid, healAmt, '黑夜調息', effects);
        }
      } else if (f.charId === 'ailan') {
        const nextCount = f.ailanNightClimateCount + 1;
        if (nextCount >= 3) {
          const updatedAilan = {
            ...f,
            ailanNightClimateCount: 0,
            ailanRevivesRemaining: f.ailanRevivesRemaining + 1,
          };
          setFighter(state, fid, updatedAilan);
          effects.push({
            id: nextUid('fx'),
            fighterId: fid,
            side: updatedAilan.side,
            text: `黑夜共鳴 · 復活次數+1 (剩${updatedAilan.ailanRevivesRemaining})`,
            tone: 'buff',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `🌙 ${updatedAilan.name} 沐浴第 3 次「黑夜」氣候，「死亡共鳴」復活次數 +1（目前剩餘 ${updatedAilan.ailanRevivesRemaining} 次）！`,
            updatedAilan.side,
            fid
          );
        } else {
          setFighter(state, fid, { ...f, ailanNightClimateCount: nextCount });
        }
      }
    });
  }

  // Start of new round: Li passive「流水銀刀」(disabled in 烈陽; +10% in 降雨, +20% in 暴風雨)
  activeIds.forEach((fid) => {
    const liFighter = getFighter(state, fid);
    if (!canFighterTriggerPassive(liFighter) || liFighter.charId !== 'li') return;
    if (isBlazingSun(state.climate)) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: liFighter.side,
        text: '烈陽 · 流水銀刀失效',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `場景氣候【烈陽】炙烤，${liFighter.name} 的被動「流水銀刀」生命回復本回合失效！`,
        liFighter.side,
        fid
      );
      return;
    }
    const climateHealBonusPct = isStormClimate(state.climate)
      ? 20
      : isRainClimate(state.climate)
        ? 10
        : 0;
    const boostPct = (liHealBoostPctForRound.get(fid) ?? 0) + climateHealBonusPct;
    const healMult = 1 + boostPct / 100;
    const missingHp = Math.max(0, liFighter.maxHp - liFighter.hp);
    const selfHeal = Math.round(missingHp * 0.08 * healMult);
    if (selfHeal > 0) {
      applyHealing(
        state,
        fid,
        selfHeal,
        boostPct > 0 ? `流水銀刀(+${boostPct}%)` : '流水銀刀',
        effects
      );
    }
    if (state.format === '2v2') {
      const livingAllies = getTargetableTeamFighters(state, liFighter.side).filter((a) => a.id !== fid);
      for (const ally of livingAllies) {
        if (ally.hp < ally.maxHp * 0.35) {
          const allyHeal = Math.round(ally.maxHp * 0.035 * healMult);
          if (allyHeal > 0) {
            applyHealing(
              state,
              ally.id,
              allyHeal,
              boostPct > 0 ? `流水銀刀·潤澤(+${boostPct}%)` : '流水銀刀·潤澤',
              effects,
              false,
              false,
              fid
            );
          }
        }
      }
    }
  });

  // Start of new round: Nitona passive「曜日幽魂」climate energy tick
  activeIds.forEach((fid) => {
    if (checkWinner(state)) return;
    const nit = getFighter(state, fid);
    if (!canFighterTriggerPassive(nit) || nit.charId !== 'nitona') return;
    if (isDayClimate(state.climate)) {
      const blazing = isBlazingSun(state.climate);
      const gain = blazing ? 10 : 5;
      applyHealing(state, fid, gain, blazing ? '烈陽日光' : '白晝日光', effects);
    } else if (isNightClimate(state.climate)) {
      const moonless = isMoonlessNight(state.climate);
      const loss = moonless ? 10 : 5;
      applyDirectHpLoss(
        state,
        fid,
        loss,
        moonless ? '無月暗夜消蝕' : '黑夜消蝕',
        effects,
        soundFlags
      );
    }
  });

  const nitonaClimateCheck = checkWinner(state);
  if (nitonaClimateCheck) {
    state.winner = nitonaClimateCheck;
    return;
  }

  // Resolve Ailan「死亡共鳴」pending revives before Cold Moon, hand refill, and turn queue rebuild
  activeIds.forEach((fid) => {
    let a = { ...getFighter(state, fid) };
    if (a.charId !== 'ailan' || a.benched || a.ailanPendingReviveRounds <= 0) return;

    const hasLivingTeammate = getLivingTeamFighters(state, a.side).some((ally) => ally.id !== fid);
    if (!hasLivingTeammate) {
      a.ailanPendingReviveRounds = 0;
      a.ailanPendingCoffinAoE = false;
      a.ailanPendingReincarnation = false;
      setFighter(state, fid, a);
      releaseImprisonedByAilan(state, fid, effects, `${a.name} 失去隊友支援`);
      return;
    }

    a.ailanPendingReviveRounds -= 1;
    if (a.ailanPendingReviveRounds > 0) {
      setFighter(state, fid, a);
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: a.side,
        text: `深淵沉眠 · 剩 ${a.ailanPendingReviveRounds} 回合`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${a.name} 尚在深淵沉眠中（將於 ${a.ailanPendingReviveRounds} 回合後復活）。`,
        a.side,
        fid
      );
      return;
    }

    const coffinAoE = a.ailanPendingCoffinAoE;
    const erosionGain = a.ailanPendingReincarnation ? 2 : 1;
    a.ailanPendingCoffinAoE = false;
    a.ailanPendingReincarnation = false;
    a.hp = a.maxHp;
    a.stunSkipActions = 0;
    a.bleedStacks = 0;
    a.poisonStacks = 0;
    a.ailanDeathErosionStacks += erosionGain;
    a = recalculateStats(a, state.climate);
    setFighter(state, fid, a);

    effects.push({
      id: nextUid('fx'),
      fighterId: fid,
      side: a.side,
      text: `死亡共鳴復活 · 侵蝕+${erosionGain}`,
      tone: 'heal',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `⚔️ ${a.name} 觸發「死亡共鳴」滿血復活（${a.hp}/${a.maxHp}），獲得 ${erosionGain} 層「死亡侵蝕」（目前 ${a.ailanDeathErosionStacks} 層，剩餘重生次數 ${a.ailanRevivesRemaining} 次）！`,
      a.side,
      fid
    );

    releaseImprisonedByAilan(state, fid, effects, `${a.name} 重返戰場`);

    if (coffinAoE) {
      const enemies = getTargetableTeamFighters(state, getEnemySide(a.side));
      for (const enemy of enemies) {
        if (checkWinner(state)) break;
        applyDeathErosionToFighter(state, enemy.id, 1, '鐵棺入墳', effects, soundFlags);
      }
    }
  });

  const ailanReviveWinnerCheck = checkWinner(state);
  if (ailanReviveWinnerCheck) {
    state.winner = ailanReviveWinnerCheck;
    return;
  }

  // Start of new round: Lushadela「冷月長明」(50% effect in Rain climates; before turn queue so speed debuff takes effect)
  applyRoundStartColdMoon(state, effects, soundFlags);

  const coldMoonCheck = checkWinner(state);
  if (coldMoonCheck) {
    state.winner = coldMoonCheck;
    return;
  }

  // Refill hands up to character max hand size (5 for Lushadela, 4 otherwise; returning cards locked by「從長計議」first)
  activeIds.forEach((fid) => {
    let p = { ...getFighter(state, fid) };
    if (!isFighterTargetable(p)) return;
    const maxHand = getMaxHandSize(p.charId, false);
    const twinDead = isTwinOneSisterDead(p);
    const newHand: CardInstance[] = [];
    const newDeck = [...p.deck];
    const skippedExcluded: CardInstance[] = [];
    for (const hc of p.hand) {
      if (twinDead && isTwinSwitchCardDefId(hc.defId)) {
        const { pyramidSealedRounds: _clr, ...clean } = hc;
        skippedExcluded.push(clean);
      } else {
        newHand.push(hc);
      }
    }
    const returnedNames: string[] = [];

    if (p.rememberedCardUids.length > 0) {
      for (const uid of p.rememberedCardUids) {
        if (newHand.length >= maxHand) break;
        const deckIdx = newDeck.findIndex((c) => c.uid === uid);
        if (deckIdx !== -1) {
          const remembered = newDeck[deckIdx];
          if (twinDead && isTwinSwitchCardDefId(remembered.defId)) continue;
          newDeck.splice(deckIdx, 1);
          newHand.push(remembered);
          returnedNames.push(remembered.name);
        }
      }
    }

    const excludedSet = new Set(p.excludedNextRoundCardUids);

    // Ine Blazing Sun + Meteor guarantee: in「烈陽」, if Ine has「流星」, next hand refill MUST draw「碎星」
    let ineGuaranteedStarbreaker = false;
    if (
      !p.isSummon &&
      p.charId === 'ine' &&
      (p.ineMeteorRounds ?? 0) > 0 &&
      isBlazingSun(state.climate) &&
      newHand.length < maxHand &&
      !newHand.some((c) => c.defId === 'ine_starbreaker')
    ) {
      const sbIdx = newDeck.findIndex(
        (c) => c.defId === 'ine_starbreaker' && !excludedSet.has(c.uid)
      );
      if (sbIdx !== -1) {
        const [sbCard] = newDeck.splice(sbIdx, 1);
        newHand.push(sbCard);
        ineGuaranteedStarbreaker = true;
      }
    }

    while (newHand.length < maxHand && newDeck.length > 0) {
      const drawn = newDeck.shift();
      if (!drawn) break;
      const lockedByKarmaDescent =
        p.charId === 'karma' &&
        p.karmaDescentLockPlays > 0 &&
        drawn.defId === 'karma_evil_god_descent';
      const lockedByTwinDeath = twinDead && isTwinSwitchCardDefId(drawn.defId);
      if (excludedSet.has(drawn.uid) || lockedByKarmaDescent || lockedByTwinDeath) {
        skippedExcluded.push(drawn);
      } else {
        newHand.push(drawn);
      }
    }

    if (skippedExcluded.length > 0) {
      newDeck.push(...skippedExcluded);
    }

    p.hand = newHand;
    p.deck = newDeck;
    p.rememberPlayedCardsThisRound = false;
    p.rememberedCardUids = [];
    p.excludedNextRoundCardUids = [];
    p = recalculateStats(p, state.climate);
    setFighter(state, fid, p);

    if (ineGuaranteedStarbreaker) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: '烈陽流星 · 必抽【碎星】',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `☀️ ${p.name} 在「烈陽」下因身上帶有「流星」，手牌補充必定抽得【碎星】！`,
        p.side,
        fid
      );
    }

    if (returnedNames.length > 0) {
      effects.push({
        id: nextUid('fx'),
        fighterId: fid,
        side: p.side,
        text: `從長計議 鎖回${returnedNames.length}張`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${p.name} 觸發【從長計議】，上回合後續打出的【${returnedNames.join('】、【')}】必定回到本回合手牌！`,
        p.side,
        fid
      );
    }
  });

  // Refill living summons' hands up to 4 cards
  for (const sid of Object.keys(state.summons ?? {}) as CombatantId[]) {
    let s = { ...getFighter(state, sid) };
    if (!s || !isFighterAlive(s)) continue;
    const maxHand = getMaxHandSize(s.charId, true);
    const newHand = [...s.hand];
    const newDeck = [...s.deck];
    while (newHand.length < maxHand && newDeck.length > 0) {
      const drawn = newDeck.shift();
      if (drawn) newHand.push(drawn);
    }
    s.hand = newHand;
    s.deck = newDeck;
    s = recalculateStats(s, state.climate);
    setFighter(state, sid, s);
  }

  // Check Idiyas 4-card White Shadow auto-unleash after refilling
  for (let chain = 0; chain < 3; chain++) {
    let triggeredAny = false;
    activeIds.forEach((fid) => {
      if (checkWinner(state)) return;
      if (unleashWhiteShadowIfFull(state, fid, effects, soundFlags)) {
        triggeredAny = true;
        if (!checkWinner(state)) {
          let p = { ...getFighter(state, fid) };
          if (isFighterTargetable(p)) {
            while (p.hand.length < 4 && p.deck.length > 0) {
              const drawn = p.deck.shift();
              if (drawn) p.hand.push(drawn);
            }
            p = recalculateStats(p, state.climate);
            setFighter(state, fid, p);
          }
        }
      }
    });
    if (!triggeredAny || checkWinner(state)) break;
  }

  const refillCheck = checkWinner(state);
  if (refillCheck) {
    state.winner = refillCheck;
    return;
  }

  // Resolve pending Nitona「神封」triggers (seal up to 8 random unsealed cards across all living fighters until round end)
  if ((state.nitonaPendingEntombTriggers ?? 0) > 0) {
    const triggers = state.nitonaPendingEntombTriggers ?? 0;
    state.nitonaPendingEntombTriggers = 0;
    for (let t = 0; t < triggers; t++) {
      const candidateSlots: Array<{ fid: FighterId; cardIdx: number }> = [];
      for (const fid of activeIds) {
        const f = getFighter(state, fid);
        if (!isFighterTargetable(f)) continue;
        f.hand.forEach((card, cardIdx) => {
          if (!isCardPyramidSealed(card)) {
            candidateSlots.push({ fid, cardIdx });
          }
        });
      }
      if (candidateSlots.length === 0) break;
      for (let i = candidateSlots.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidateSlots[i], candidateSlots[j]] = [candidateSlots[j], candidateSlots[i]];
      }
      const chosen = candidateSlots.slice(0, 8);
      const sealedCountByFighter = new Map<FighterId, number>();
      for (const slot of chosen) {
        const targetF = { ...getFighter(state, slot.fid) };
        const handCopy = [...targetF.hand];
        if (handCopy[slot.cardIdx]) {
          handCopy[slot.cardIdx] = {
            ...handCopy[slot.cardIdx],
            pyramidSealedRounds: Math.max(handCopy[slot.cardIdx].pyramidSealedRounds ?? 0, 1),
          };
          targetF.hand = handCopy;
          setFighter(state, slot.fid, targetF);
          sealedCountByFighter.set(slot.fid, (sealedCountByFighter.get(slot.fid) ?? 0) + 1);
        }
      }
      const summaryParts: string[] = [];
      sealedCountByFighter.forEach((count, fid) => {
        const tf = getFighter(state, fid);
        effects.push({
          id: nextUid('fx'),
          fighterId: fid,
          side: tf.side,
          text: `神封封印 ${count} 張`,
          tone: 'debuff',
        });
        summaryParts.push(`${tf.name} ${count} 張`);
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🏺 【神封】降臨！全場隨機將 ${chosen.length} 張手牌封入金字塔（${summaryParts.join('、')}），持續至本回合結束！`
      );
    }
  }

  refreshNegativeBattlefieldMirrors(state, {
    preserveExistingHp: !isNegativeBattlefieldInteractionRound(state.round),
    preserveHpForIds: preserveNegHpIds,
  });
  syncSelectedTargets(state);

  // Recompute speed-sorted turn queue among all living targetable non-Karma combatants
  const newQueue = buildSpeedTurnQueue(state.fighters, state.format, state.summons);
  if (newQueue.length === 0) {
    const hasPendingAilanRevive = activeIds.some(
      (fid) => state.fighters[fid].ailanPendingReviveRounds > 0
    );
    if (hasPendingAilanRevive) {
      addLog(
        state.logs,
        state.round,
        'system',
        `場上暫無可主動行動角色，推進至下一回合等待深淵復甦！`
      );
      advanceRound(state, effects, soundFlags);
      return;
    }
    state.turnQueue = [];
    state.winner = 'DRAW';
    addLog(
      state.logs,
      state.round,
      'ko',
      '場上僅存無法主動行動的「業」，雙方陷入永恆僵局，平手收場！'
    );
    return;
  }
  const firstFighterId = newQueue[0];
  let firstActor = { ...getFighter(state, firstFighterId) };
  if (firstActor.charId === 'daioshuke' && !firstActor.isSummon) {
    if (firstActor.daioshukeExtraPlayNext) {
      firstActor.daioshukeExtraPlayNext = false;
      firstActor.daioshukeBonusActionActiveThisTurn = true;
    }
    firstActor.daioshukeFloodBonusUsedThisTurn = (firstActor.daioshukeSignalFloodRounds ?? 0) > 0;
    setFighter(state, firstFighterId, firstActor);
  }
  const firstTargetId = getDefaultTargetId(
    state,
    firstActor.side,
    state.selectedTargetByTeam[firstActor.side]
  );
  const actionsTotal = getEffectiveTurnActionCount(state, firstFighterId, firstTargetId);

  if (firstActor.charId === 'celesa' && !firstActor.isSummon) {
    setFighter(state, firstFighterId, {
      ...firstActor,
      celesaBonusActionUsedThisTurn: firstActor.celesaTacticsStacks >= 8,
    });
  }

  state.turnQueue = newQueue;
  state.activeFighterId = firstFighterId;
  state.activeSide = firstActor.side;
  state.actionsRemaining = actionsTotal;
  state.actionsTotalThisTurn = actionsTotal;

  queueShulkVisions(state);

  addLog(
    state.logs,
    state.round,
    'system',
    `── 第 ${state.round} 回合開始 ── 存活單位補滿手牌，${firstActor.name}（速度 ${firstActor.speed}）先手行動（可出 ${actionsTotal} 張）。`
  );
}

function resolveNextKarmaOrResumeTurn(
  state: BattleState,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
) {
  while (state.karmaInterruptQueue.length > 0) {
    const nextKarmaId = state.karmaInterruptQueue.shift()!;
    const nextKarma = getFighter(state, nextKarmaId);
    if (isFighterTargetable(nextKarma) && nextKarma.hand.length > 0) {
      state.activeFighterId = nextKarmaId;
      state.activeSide = nextKarma.side;
      state.actionsRemaining = 1;
      state.actionsTotalThisTurn = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId: nextKarmaId,
        side: nextKarma.side,
        text: '惡神指引 · 反擊出牌！',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🖤 ${nextKarma.name} 觸發被動「惡神指引」，輪到其反擊出牌（1 張）！`,
        nextKarma.side,
        nextKarmaId
      );
      return;
    }
  }

  const ctx = state.interruptedTurnContext;
  state.interruptedTurnContext = null;

  if (!ctx) {
    advanceTurnToNextLivingFighter(state, state.activeFighterId, effects);
    return;
  }

  if (ctx.pendingRoundEnd) {
    advanceRound(state, effects, soundFlags);
    return;
  }

  const resumeActor = getFighter(state, ctx.resumeFighterId);
  if (ctx.pendingEndTurn || !isFighterTargetable(resumeActor) || ctx.resumeActionsRemaining <= 0) {
    advanceTurnToNextLivingFighter(state, ctx.resumeFighterId, effects);
    return;
  }

  state.activeFighterId = ctx.resumeFighterId;
  state.activeSide = ctx.resumeSide;
  state.actionsRemaining = ctx.resumeActionsRemaining;
  state.actionsTotalThisTurn = ctx.resumeActionsTotalThisTurn;
}

function advanceTurnToNextLivingFighter(
  state: BattleState,
  finishedFighterId: CombatantId,
  effects?: FloatingEffect[]
) {
  const isTurnEligible = (c?: PlayerState) =>
    Boolean(c && isFighterTargetable(c) && c.charId !== 'karma' && !(c.isSummon && c.summonPendingActivation));

  const livingQueue = state.turnQueue.filter((id) => isTurnEligible(getFighter(state, id)));
  const rotated = livingQueue.filter((id) => id !== finishedFighterId);
  if (isTurnEligible(getFighter(state, finishedFighterId))) {
    rotated.push(finishedFighterId);
  }
  let queue =
    rotated.length > 0 ? rotated : buildSpeedTurnQueue(state.fighters, state.format, state.summons);
  if (queue.length === 0) {
    const hasPendingAilanRevive = getAllFighterIds(state.format).some(
      (fid) => state.fighters[fid].ailanPendingReviveRounds > 0
    );
    if (hasPendingAilanRevive) {
      advanceRound(state, effects ?? [], { parry: false, heavy: false, slash: false });
      return;
    }
    state.turnQueue = [];
    if (!state.winner) {
      state.winner = checkWinner(state) ?? 'DRAW';
      if (state.winner === 'DRAW') {
        addLog(
          state.logs,
          state.round,
          'ko',
          '場上僅存無法主動行動的「業」，雙方陷入永恆僵局，平手收場！'
        );
      }
    }
    return;
  }

  const finishedActor = getFighter(state, finishedFighterId);
  if (
    finishedActor &&
    (finishedActor.daioshukeBonusActionActiveThisTurn || finishedActor.daioshukeFloodBonusUsedThisTurn)
  ) {
    setFighter(state, finishedFighterId, {
      ...finishedActor,
      daioshukeBonusActionActiveThisTurn: false,
      daioshukeFloodBonusUsedThisTurn: false,
    });
  }

  for (let attempt = 0; attempt < queue.length; attempt++) {
    const candidateId = queue[0];
    const candidate = { ...getFighter(state, candidateId) };
    let candidateUpdated = false;
    if (candidate.charId === 'daioshuke' && !candidate.isSummon) {
      if (candidate.daioshukeExtraPlayNext) {
        candidate.daioshukeExtraPlayNext = false;
        candidate.daioshukeBonusActionActiveThisTurn = true;
        candidateUpdated = true;
      } else if (candidate.daioshukeBonusActionActiveThisTurn) {
        candidate.daioshukeBonusActionActiveThisTurn = false;
        candidateUpdated = true;
      }
      const nextFloodUsed = (candidate.daioshukeSignalFloodRounds ?? 0) > 0;
      if (candidate.daioshukeFloodBonusUsedThisTurn !== nextFloodUsed) {
        candidate.daioshukeFloodBonusUsedThisTurn = nextFloodUsed;
        candidateUpdated = true;
      }
    }
    if (candidate.ineFreeDiscardUsedThisAction || candidate.luoFreeDiscardUsedThisAction) {
      candidate.ineFreeDiscardUsedThisAction = false;
      candidate.luoFreeDiscardUsedThisAction = false;
      candidateUpdated = true;
    }
    if (candidateUpdated) {
      setFighter(state, candidateId, candidate);
    }

    const candidateTargetId = getDefaultTargetId(
      state,
      candidate.side,
      state.selectedTargetByTeam[candidate.side]
    );
    state.selectedTargetByTeam[candidate.side] = candidateTargetId;
    let quota = getEffectiveTurnActionCount(state, candidateId, candidateTargetId);
    if (candidate.charId === 'celesa' && !candidate.isSummon) {
      candidate.celesaBonusActionUsedThisTurn = candidate.celesaTacticsStacks >= 8;
      setFighter(state, candidateId, candidate);
    }

    if (candidate.stunSkipActions > 0) {
      const consumed = Math.min(quota, candidate.stunSkipActions);
      candidate.stunSkipActions -= consumed;
      setFighter(state, candidateId, candidate);
      quota -= consumed;
      if (quota <= 0) {
        if (effects) {
          effects.push({
            id: nextUid('fx'),
            fighterId: candidateId,
            side: candidate.side,
            text: '暈眩 · 錯過出牌',
            tone: 'debuff',
          });
        }
        addLog(
          state.logs,
          state.round,
          'action',
          `💫 ${candidate.name} 處於暈眩狀態，錯過一次出牌機會！`,
          candidate.side,
          candidateId
        );
        // Rotate skipped fighter to the back of the queue unless everyone is stunned
        if (attempt < queue.length - 1) {
          queue = [...queue.slice(1), candidateId];
          continue;
        }
        quota = 1;
      } else {
        addLog(
          state.logs,
          state.round,
          'action',
          `💫 ${candidate.name} 受暈眩影響損失 ${consumed} 次出牌機會（本回合改為出 ${quota} 張）。`,
          candidate.side,
          candidateId
        );
      }
    }

    state.turnQueue = queue;
    state.activeFighterId = candidateId;
    state.activeSide = candidate.side;
    state.actionsRemaining = quota;
    state.actionsTotalThisTurn = quota;
    return;
  }
}

const VALID_LUO_GUESS_DEFS = new Set<LuoGuessDefId>([
  'luo_grope',
  'luo_point',
  'luo_clear_mirror',
]);

export function isValidLuoGuessDefId(
  id: unknown,
  difficulty: GameDifficulty = 'normal'
): id is LuoGuessDefId {
  if (typeof id !== 'string') return false;
  if (difficulty === 'simple') {
    return id === 'luo_grope' || id === 'luo_point';
  }
  return VALID_LUO_GUESS_DEFS.has(id as LuoGuessDefId);
}

function buildLuoEliminatedGuessMap(player: PlayerState): Record<string, LuoGuessDefId> {
  const allGuessIds: LuoGuessDefId[] = ['luo_grope', 'luo_point', 'luo_clear_mirror'];
  const result: Record<string, LuoGuessDefId> = {};
  for (const c of [...player.hand, ...player.deck]) {
    if (c.defId === 'luo_grope' || c.defId === 'luo_point' || c.defId === 'luo_clear_mirror') {
      const wrongChoices = allGuessIds.filter((id) => id !== c.defId);
      result[c.uid] = wrongChoices[Math.floor(Math.random() * wrongChoices.length)];
    }
  }
  return result;
}

/**
 * Picks a blind guess for AI Luoluowei purely from public board state (never peeks at face-down hand cards).
 */
export function pickAiLuoluoweiGuess(
  state: BattleState,
  fighterId: CombatantId,
  cardUid?: string
): LuoGuessDefId {
  const actor = getFighter(state, fighterId);
  if (!actor) return 'luo_grope';
  const isSimple = state.difficulty === 'simple';
  const allOptions: LuoGuessDefId[] = isSimple
    ? ['luo_grope', 'luo_point']
    : ['luo_grope', 'luo_point', 'luo_clear_mirror'];
  const eliminated =
    !isSimple && actor.luoEliminateWrongNext && cardUid
      ? actor.luoEliminatedGuessByCardUid?.[cardUid]
      : undefined;
  const available = eliminated ? allOptions.filter((id) => id !== eliminated) : allOptions;

  if (
    available.includes('luo_clear_mirror') &&
    !actor.luoDoubleGuessNext &&
    (actor.hand.length >= 2 || state.format === '2v2') &&
    Math.random() < 0.34
  ) {
    return 'luo_clear_mirror';
  }
  if (available.includes('luo_grope') && actor.hp < actor.maxHp * 0.65) {
    if (!available.includes('luo_point') || Math.random() < 0.58) return 'luo_grope';
    return 'luo_point';
  }
  const enemyHasStrongDeputy =
    state.format === '2v2' &&
    getTargetableTeamFighters(state, getEnemySide(actor.side)).some(
      (f) => f.slot === 1 && (f.luoNextDmgHalvedStacks ?? 0) === 0
    );
  if (available.includes('luo_point') && enemyHasStrongDeputy && Math.random() < 0.5) {
    return 'luo_point';
  }
  return available[Math.floor(Math.random() * available.length)] ?? 'luo_grope';
}

const DAI_COMBO_PRIORITY_CODES = ['***', '**&', '#**', '#&*', '#&&', '&&&', '&*#'] as const;

function matchesCapacitorPattern(
  slots: CapacitorSymbol[],
  code: string
): boolean {
  if (slots.length !== 3 || code.length !== 3) return false;
  for (let i = 0; i < 3; i++) {
    const slot = slots[i];
    const target = code[i];
    if (slot !== '!' && slot !== target) return false;
  }
  return true;
}

function resolveDaioshukeCombo(slots: CapacitorSymbol[]) {
  for (const code of DAI_COMBO_PRIORITY_CODES) {
    if (matchesCapacitorPattern(slots, code)) {
      return DAI_CAPACITOR_COMBOS.find((c) => c.code === code) ?? null;
    }
  }
  return null;
}

function insertDaioshukeCapacitorSymbol(
  state: BattleState,
  fighterId: CombatantId,
  symbol: CapacitorSymbol,
  effects: FloatingEffect[],
  soundFlags: { parry: boolean; heavy: boolean; slash: boolean }
): void {
  let actor = { ...getFighter(state, fighterId) };
  const side = actor.side;
  const prevSlots = (actor.capacitorSlots ?? []).slice(0, 3);
  const nextSlots: CapacitorSymbol[] = prevSlots.length >= 3 ? [symbol] : [...prevSlots, symbol];
  actor.capacitorSlots = nextSlots;
  setFighter(state, fighterId, actor);

  effects.push({
    id: nextUid('fx'),
    fighterId,
    side,
    text: `電容填入「${symbol}」(${nextSlots.length}/3)`,
    tone: 'buff',
  });
  addLog(
    state.logs,
    state.round,
    'buff',
    `🔌 ${actor.name} 將「${symbol}」填入電容空位（目前：【${nextSlots.join(' ')}】，${nextSlots.length}/3）。`,
    side,
    fighterId
  );

  if (nextSlots.length < 3) return;

  const filledLabel = nextSlots.join('');
  const matchedCombo = resolveDaioshukeCombo(nextSlots);

  actor = { ...getFighter(state, fighterId), capacitorSlots: [] };

  if (!matchedCombo) {
    setFighter(state, fighterId, actor);
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: '電容無對應效果 · 清空',
      tone: 'debuff',
    });
    addLog(
      state.logs,
      state.round,
      'system',
      `⚡ ${actor.name} 的電容空位已滿【${filledLabel}】，未對應任何組合效果，移除全數電容符號。`,
      side,
      fighterId
    );
    return;
  }

  switch (matchedCombo.code) {
    case '#&*': {
      actor.timedModifiers.push({
        id: nextUid('spd'),
        label: '電容加速＃＆＊',
        type: 'speed_buff',
        amount: 4,
        roundsRemaining: 2,
      });
      actor = recalculateStats(actor, state.climate);
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＃＆＊：速度 +4 (1T)',
        tone: 'speedUp',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚡ ${actor.name} 觸發電容組合【${filledLabel} → ＃＆＊】：速度提高 4 點（持續 1 回合）！`,
        side,
        fighterId
      );
      break;
    }

    case '#&&': {
      actor.timedModifiers.push({
        id: nextUid('ref'),
        label: '電容反彈＃＆＆',
        type: 'daioshuke_reflect',
        amount: 50,
        roundsRemaining: 2,
      });
      actor = recalculateStats(actor, state.climate);
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＃＆＆：反彈 50% 傷害 (1T)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🛡️ ${actor.name} 觸發電容組合【${filledLabel} → ＃＆＆】：反彈 50% 受到的傷害（持續 1 回合）！`,
        side,
        fighterId
      );
      break;
    }

    case '#**': {
      actor.daioshukeExtraPlayNext = true;
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＃＊＊：下次多出 1 張',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚡ ${actor.name} 觸發電容組合【${filledLabel} → ＃＊＊】：下次出牌行動能多出一張牌！`,
        side,
        fighterId
      );
      break;
    }

    case '&*#': {
      actor.daioshukeFreeSwapPending = true;
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＆＊＃：下回無限換位',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔄 ${actor.name} 觸發電容組合【${filledLabel} → ＆＊＃】：下回合可不消耗出牌次數無限制調換己方前鋒與副將！`,
        side,
        fighterId
      );
      break;
    }

    case '&&&': {
      actor.timedModifiers.push({
        id: nextUid('heal'),
        label: '電容回能＆＆＆',
        type: 'daioshuke_play_heal',
        amount: 1,
        roundsRemaining: 2,
      });
      actor = recalculateStats(actor, state.climate);
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＆＆＆：每出牌回 1% 命 (1T)',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `💚 ${actor.name} 觸發電容組合【${filledLabel} → ＆＆＆】：1 回合內每有角色出牌，恢復 1% 最大生命！`,
        side,
        fighterId
      );
      break;
    }

    case '**&': {
      actor.timedModifiers.push({
        id: nextUid('arm'),
        label: '電容護甲＊＊＆',
        type: 'armor',
        amount: 30,
        roundsRemaining: 2,
      });
      actor = recalculateStats(actor, state.climate);
      setFighter(state, fighterId, actor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＊＊＆：護甲 +30 (1T)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🛡️ ${actor.name} 觸發電容組合【${filledLabel} → ＊＊＆】：獲得 30 點護甲（持續 1 回合）！`,
        side,
        fighterId
      );
      break;
    }

    case '***': {
      actor.timedModifiers.push({
        id: nextUid('atk'),
        label: '電容倍攻＊＊＊',
        type: 'daioshuke_double_atk',
        amount: 100,
        roundsRemaining: 2,
      });
      actor = recalculateStats(actor, state.climate);
      setFighter(state, fighterId, actor);
      soundFlags.heavy = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '電容＊＊＊：攻擊力翻倍 (1T)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${actor.name} 觸發電容組合【${filledLabel} → ＊＊＊】：攻擊力翻倍（持續 1 回合，當前攻擊力 ${actor.atk}）！`,
        side,
        fighterId
      );
      break;
    }
  }
}

export function playCard(
  currentState: BattleState,
  fighterId: CombatantId,
  cardUid: string,
  targetId?: CombatantId,
  guessedDefId?: LuoGuessDefId,
  burialSealCount?: number,
  _capacitorChoice?: CapacitorChoice,
  targetBattlefield?: 'main' | 'negative'
): PlayCardOutcome {
  const preActor = getFighter(currentState, fighterId);
  if (
    currentState.winner ||
    currentState.activeFighterId !== fighterId ||
    currentState.shulkVisionPendingQueue.length > 0 ||
    currentState.ailanImprisonPendingQueue.length > 0 ||
    !preActor ||
    !isFighterTargetable(preActor) ||
    (preActor.isSummon && preActor.summonPendingActivation) ||
    isKagetsukiMoonlessBlocked(currentState, fighterId)
  ) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const actorIsAnastasiaFront = isAnastasiaFrontMode(preActor);
  if (targetBattlefield === 'negative' && !actorIsAnastasiaFront) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const preCard = preActor.hand.find((c) => c.uid === cardUid);
  if (!preCard || isCardBlockedByPyramid(preCard)) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }
  if (isEnemyTargetingCardDef(preCard.defId)) {
    if (actorIsAnastasiaFront) {
      if (getTargetableNegativeEnemyCombatants(currentState, getEnemySide(preActor.side)).length === 0) {
        return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
      }
    } else if (getTargetableEnemyCombatants(currentState, getEnemySide(preActor.side)).length === 0) {
      return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
    }
  }

  const state = cloneBattleState(currentState);
  const aliveBefore = captureAliveSnapshot(state);
  state.turnSequence += 1;
  state.moonlessPassCount = 0;

  const actor = { ...getFighter(state, fighterId) };
  const side = actor.side;
  const oppSide = getEnemySide(side);
  const cardIndex = actor.hand.findIndex((c) => c.uid === cardUid);
  if (cardIndex === -1) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const candidateCard = actor.hand[cardIndex];
  const isAllySupport = isAllySupportCardDef(candidateCard.defId);
  const isAnastasiaNegTargeting = actorIsAnastasiaFront && isEnemyTargetingCardDef(candidateCard.defId);
  const resolvedTargetId = isAnastasiaNegTargeting
    ? getDefaultNegativeTargetId(
        state,
        side,
        targetId ?? state.selectedNegativeTargetByTeam?.[side]
      )
    : isAllySupport
      ? getDefaultTargetId(state, side, state.selectedTargetByTeam[side])
      : getDefaultTargetId(state, side, targetId ?? state.selectedTargetByTeam[side], true);
  const allyFallback =
    targetId && !targetId.startsWith('summon_') ? (targetId as FighterId) : undefined;
  const resolvedAllyTargetId = isAllySupport
    ? getDefaultAllyTargetId(state, side, allyFallback ?? state.selectedAllyTargetByTeam[side], fighterId)
    : getDefaultAllyTargetId(state, side, state.selectedAllyTargetByTeam[side], fighterId);

  if (isAllySupport) {
    state.selectedAllyTargetByTeam[side] = resolvedAllyTargetId;
  } else if (isAnastasiaNegTargeting) {
    state.selectedNegativeTargetByTeam = {
      left: state.selectedNegativeTargetByTeam?.left ?? 'right_0',
      right: state.selectedNegativeTargetByTeam?.right ?? 'left_0',
      [side]: resolvedTargetId,
    };
  } else {
    state.selectedTargetByTeam[side] = resolvedTargetId;
  }

  const displayTargetId = isAllySupport ? resolvedAllyTargetId : resolvedTargetId;
  const targetFighter = isAnastasiaNegTargeting
    ? getNegativeFighter(state, displayTargetId) ?? getFighter(state, displayTargetId)
    : getFighter(state, displayTargetId);

  // Determine 2v2 deputy-targeting rules for this card play
  const isTargetingEnemyDeputy =
    state.format === '2v2' &&
    !isAllySupport &&
    isEnemyTargetingCardDef(candidateCard.defId) &&
    targetFighter.side === oppSide &&
    targetFighter.slot === 1;
  let shulkUsedJumpDeputyCharge = false;
  if (
    isTargetingEnemyDeputy &&
    actor.charId === 'shulk' &&
    actor.shulkJumpDeputyCharges > 0
  ) {
    actor.shulkJumpDeputyCharges -= 1;
    shulkUsedJumpDeputyCharge = true;
  }

  const [playedCard] = actor.hand.splice(cardIndex, 1);
  // Played card returns to the bottom of the character's deck (strip any pyramid seal)
  const { pyramidSealedRounds: _playedSeal, ...cleanPlayedCard } = playedCard;
  actor.deck.push(cleanPlayedCard);
  if (actor.rememberPlayedCardsThisRound && !actor.rememberedCardUids.includes(playedCard.uid)) {
    actor.rememberedCardUids.push(playedCard.uid);
  }
  if (
    (playedCard.defId === 'shulk_speed' ||
      playedCard.defId === 'shulk_jump' ||
      playedCard.defId === 'shulk_shield' ||
      playedCard.defId === 'shulk_buster' ||
      playedCard.defId === 'shulk_smash') &&
    !actor.excludedNextRoundCardUids.includes(playedCard.uid)
  ) {
    actor.excludedNextRoundCardUids.push(playedCard.uid);
  }
  actor.stats = {
    ...actor.stats,
    cardsPlayed: actor.stats.cardsPlayed + 1,
  };

  // Luoluowei「心盲妄想」: evaluate blind guess &「妄想成真」/「心如明鏡」before banner/log
  const isLuoGuessPlay =
    !actor.isSummon && actor.charId === 'luoluowei' && playedCard.defId !== 'luo_delusion';
  let effectiveDefId = playedCard.defId;
  let luoUsedDelusion = false;
  let luoHadDouble = false;
  let bannerCard: CardInstance = playedCard;

  if (isLuoGuessPlay) {
    const difficulty = normalizeDifficulty(state.difficulty);
    const chosenGuess: LuoGuessDefId = isValidLuoGuessDefId(guessedDefId, difficulty)
      ? guessedDefId
      : pickAiLuoluoweiGuess(state, fighterId, playedCard.uid);
    const guessSpec = LUOLUOWEI_GUESS_CARD_DEFS.find((c) => c.id === chosenGuess)!;
    luoHadDouble = Boolean(actor.luoDoubleGuessNext);
    actor.luoDoubleGuessNext = false;
    actor.luoEliminateWrongNext = false;
    actor.luoEliminatedGuessByCardUid = {};

    if ((actor.luoDelusionCharges ?? 0) > 0) {
      actor.luoDelusionCharges = Math.max(0, actor.luoDelusionCharges - 1);
      luoUsedDelusion = true;
      effectiveDefId = chosenGuess;
      bannerCard = {
        ...playedCard,
        defId: guessSpec.id,
        name: guessSpec.name,
        category: guessSpec.category,
        summary: guessSpec.summary,
        briefDescription: guessSpec.briefDescription,
        description: guessSpec.description,
        traitLabel: guessSpec.traitLabel,
      };
    } else if (playedCard.defId === chosenGuess) {
      effectiveDefId = chosenGuess;
      bannerCard = {
        ...playedCard,
        defId: guessSpec.id,
        name: guessSpec.name,
        category: guessSpec.category,
        summary: guessSpec.summary,
        briefDescription: guessSpec.briefDescription,
        description: guessSpec.description,
        traitLabel: guessSpec.traitLabel,
      };
    } else {
      effectiveDefId = 'luo_miss';
      bannerCard = {
        ...playedCard,
        defId: 'luo_miss',
        name: `猜測「${guessSpec.name}」失敗`,
        category: 'buff',
        summary: `誤猜為【${guessSpec.name}】（實際為【${playedCard.name}】），無效果丟棄`,
        briefDescription: '猜測與實際牌面不符，無效果並直接丟棄。',
        description: `猜測為【${guessSpec.name}】，實際牌面為【${playedCard.name}】，無效果並直接丟棄。`,
        traitLabel: '猜測失敗',
      };
    }
  }

  setFighter(state, fighterId, actor);

  state.lastPlayed = {
    id: nextUid('banner'),
    fighterId,
    side,
    playerName: actor.name,
    targetId: displayTargetId,
    targetName: targetFighter.name,
    card: bannerCard,
  };

  const effects: FloatingEffect[] = [];
  const soundFlags = { parry: false, heavy: false, slash: false };
  let extraActionGranted = 0;
  let triggeredStanceSwitch = false;
  let cardFizzled = false;

  const consumeTimeRotation = (count: number): number => {
    const p = { ...getFighter(state, fighterId) };
    const consumed = Math.min(p.timeRotationStacks, count);
    if (consumed <= 0) return 0;
    p.timeRotationStacks -= consumed;
    setFighter(state, fighterId, recalculateStats(p, state.climate));
    return consumed;
  };

  addLog(
    state.logs,
    state.round,
    'action',
    isLuoGuessPlay
      ? `${actor.name} 選定背面手牌並臆測【${bannerCard.name}】`
      : `${actor.name} 對 ${displayTargetId === fighterId ? '自身' : targetFighter.name} 打出了【${playedCard.name}】`,
    side,
    fighterId
  );

  const speedsBeforeCard = captureLivingSpeeds(state);
  const actorPreCard = getFighter(state, fighterId);
  const speedSnapshotBefore = {
    speed: actorPreCard.speed,
    baseSpeed: actorPreCard.baseSpeed,
    pendingSpeedBuffs: [...actorPreCard.pendingSpeedBuffs],
    speedMods: actorPreCard.timedModifiers.filter(
      (m) => m.type === 'speed_buff' || m.type === 'speed_debuff'
    ),
    marchStacks: actorPreCard.marchStacks,
    shulkPendingDoubleSpeed: actorPreCard.shulkPendingDoubleSpeed,
    timeRotationStacks: actorPreCard.timeRotationStacks,
  };

  // Manas「沿溪而行」: bonus armor granted to teammate lasts until Manas's next card play
  if (actorPreCard.charId === 'manas') {
    for (const ally of getTargetableTeamFighters(state, side)) {
      if (ally.manasStreamArmor > 0) {
        const clearedAlly = recalculateStats({ ...ally, manasStreamArmor: 0 }, state.climate);
        setFighter(state, ally.id, clearedAlly);
      }
    }
  }

  const sunBlessingActiveIdsBeforeSwitch = getAllFighterIds(state.format).filter((fid) => {
    const f = getFighter(state, fid);
    return canFighterTriggerPassive(f) && f.charId === 'nitona' && f.nitonaSunBlessingActive;
  });
  const daiPlayHealActiveIdsBeforeSwitch = getAllFighterIds(state.format).filter((fid) => {
    const f = getFighter(state, fid);
    return (
      canFighterTriggerPassive(f) &&
      ((f.daioshukeSignalFloodRounds ?? 0) > 0 ||
        f.timedModifiers.some((m) => m.type === 'daioshuke_play_heal'))
    );
  });

  activeCardVisionCtx = {
    state,
    actorId: fighterId,
    triggeredAttack: false,
    triggeredHeal: false,
    shulkDeputyDamageBoost: shulkUsedJumpDeputyCharge,
  };
  const cardKarmaTracker: ActiveCardKarmaTracker = {
    state,
    actorId: fighterId,
    cardDamageTakenByFighter: {},
    attackedTargetIds: new Set<CombatantId>(),
    startedWithKarmaAttackCurse: actorPreCard.karmaAttackCurseActive,
    consumedKarmaAttackCurse: false,
    emittedKarmaCurseFx: false,
    startedWithAilanDeathPriceAtkBoostPct: actorPreCard.ailanDeathPriceAtkBoostPct ?? 0,
    consumedAilanDeathPriceAtkBoost: false,
    emittedAilanAtkBoostFx: false,
    startedWithLuoDmgHalved: (actorPreCard.luoNextDmgHalvedStacks ?? 0) > 0,
    consumedLuoDmgHalved: false,
    emittedLuoDmgHalvedFx: false,
  };
  activeCardKarmaTracker = cardKarmaTracker;

  if (shulkUsedJumpDeputyCharge) {
    effects.push({
      id: nextUid('fx'),
      fighterId,
      side,
      text: `襲 · 副將強襲 +20%傷`,
      tone: 'buff',
    });
    addLog(
      state.logs,
      state.round,
      'buff',
      `🕊️ ${actor.name} 觸發秘式「襲」副將強化（剩餘 ${actor.shulkJumpDeputyCharges} 次）：本次攻擊副將免除降速懲罰並提升 20% 傷害！`,
      side,
      fighterId
    );
  }

  const ineOpeningBefore = actorPreCard.ineOpeningStacks ?? 0;
  const ineIntoArrayBefore = actorPreCard.ineIntoArrayStacks ?? 0;
  const ineMeteorBefore = actorPreCard.ineMeteorRounds ?? 0;
  const twinFormBeforeCard: 'vivian' | 'anastasia' | null =
    !actorPreCard.isSummon && actorPreCard.charId === 'vivian_anastasia'
      ? actorPreCard.twinMode === 'anastasia'
        ? 'anastasia'
        : 'vivian'
      : null;
  const vaChaosBuffsCountBefore =
    !actorPreCard.isSummon &&
    actorPreCard.charId === 'vivian_anastasia' &&
    actorPreCard.twinMode === 'anastasia'
      ? (actorPreCard.vaChaosAtkBuffs?.length ?? 0)
      : 0;

  try {
    // Ine「上挑」(+入陣) next-play fumble check
    const nextPlayFumbled = Boolean(actorPreCard.nextPlayFumble);
    if (nextPlayFumbled) {
      const consumedActor = { ...getFighter(state, fighterId), nextPlayFumble: false };
      setFighter(state, fighterId, consumedActor);
    }

    // Wet「潮濕」check: 6% chance per stack (0% for Li) that the played card fizzles with no effect
    const actorWetStacks = getWetStacks(actorPreCard);
    const wetFailChance = getWetFailChance(actorPreCard);
    const wetFizzled = !nextPlayFumbled && actorWetStacks > 0 && Math.random() < wetFailChance;

    // Calaway in「黑夜」type climate: 1/8 chance to misfire (card played with no effect)
    const calawayNightFizzled =
      !nextPlayFumbled &&
      !wetFizzled &&
      actorPreCard.charId === 'calaway' &&
      isNightClimate(state.climate) &&
      Math.random() < 1 / 8;

    if (nextPlayFumbled) {
      cardFizzled = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '上挑干擾 · 出牌失手！',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `💫 ${actor.name} 受「上挑」劍勢震盪影響，本次打出的【${playedCard.name}】失手未能生效！`,
        side,
        fighterId
      );
    } else if (wetFizzled) {
      cardFizzled = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `潮濕失手 (${Math.round(wetFailChance * 100)}%)`,
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `💧 ${actor.name} 受「潮濕」（${actorWetStacks} 層，${Math.round(wetFailChance * 100)}% 機率）干擾，【${playedCard.name}】打出但未能生效！`,
        side,
        fighterId
      );
    } else if (calawayNightFizzled) {
      cardFizzled = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '黑夜失手 (12.5%)',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🌙 ${actor.name} 受「黑夜」干擾（12.5% 機率），【${playedCard.name}】失手未能生效！`,
        side,
        fighterId
      );
    } else {
    // Resolve card mechanics
    switch (effectiveDefId) {
    // ────────── 曉 (Akatsuki - 心合 & 鋒刃) ──────────
    case 'aki_battou': {
      const freshActor = { ...getFighter(state, fighterId) };
      const multiplier = Math.pow(2, freshActor.weigoStacks);
      const dmg = Math.round(freshActor.atk * multiplier);
      const usedWeigo = freshActor.weigoStacks;
      freshActor.weigoStacks = 0;
      freshActor.pendingSpeedBuffs = [
        ...freshActor.pendingSpeedBuffs,
        { label: '拔刀加速', amount: 2 },
      ];
      setFighter(state, fighterId, freshActor);

      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: usedWeigo > 0 ? `拔刀斬 (威合×${multiplier})` : '拔刀斬',
        effects,
        soundFlags,
      });

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '下回合速度 +2',
        tone: 'buff',
      });
      addLog(state.logs, state.round, 'buff', `${freshActor.name} 下回合速度將提高 2 點。`, side, fighterId);
      break;
    }

    case 'aki_iai_flash': {
      const freshActor = { ...getFighter(state, fighterId) };
      if (freshActor.iaiParryStacks < 3) {
        freshActor.iaiParryStacks += 1;
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `居合閃 (${freshActor.iaiParryStacks}/3)`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 進入【居合閃】守勢（${freshActor.iaiParryStacks}/3 層），可抵擋下次受傷並反彈 75% 傷害。`,
          side,
          fighterId
        );
      } else {
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '居合閃滿層 · 全體斬！',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 的【居合閃】已達 3 層滿層！劍氣溢出對敵方全體造成 4% 最大生命值傷害！`,
          side,
          fighterId
        );
        const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
        for (const enemy of livingEnemies) {
          if (checkWinner(state) || !isFighterTargetable(getFighter(state, enemy.id))) continue;
          const aoeDmg = Math.round(enemy.maxHp / 25);
          if (aoeDmg > 0) {
            applyDamageInstance({
              state,
              attackerId: fighterId,
              targetId: enemy.id,
              rawDamage: aoeDmg,
              ignoreArmor: false,
              canTriggerReflect: true,
              isDirectAttack: true,
              isAoe: true,
              label: '居合閃(滿層)',
              effects,
              soundFlags,
            });
          }
        }
      }
      break;
    }

    case 'aki_weigo': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.weigoStacks += 1;
      const nextMult = Math.pow(2, freshActor.weigoStacks);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `威合 ×${nextMult}`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 蓄力【威合】，下次拔刀斬傷害將翻倍為 ${nextMult}×！`,
        side,
        fighterId
      );
      break;
    }

    case 'aki_three_step': {
      const freshActor = getFighter(state, fighterId);
      const opponent = getFighter(state, resolvedTargetId);
      const ratios = [1 / 4, 1 / 3, 1 / 5];
      const bonusTrueDmg = Math.round(opponent.maxHp / 40);

      ratios.forEach((ratio, idx) => {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, resolvedTargetId))) return;
        const physDmg = Math.round(freshActor.atk * ratio);
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: physDmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: `踏步三劈斬 第${idx + 1}段`,
          effects,
          soundFlags,
        });
        if (checkWinner(state) || !isFighterAlive(getFighter(state, resolvedTargetId))) return;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: bonusTrueDmg,
          ignoreArmor: true,
          canTriggerReflect: true,
          isDirectAttack: false,
          allowSummonOverflow: true,
          label: `踏步三劈斬 第${idx + 1}段破甲`,
          effects,
          soundFlags,
        });
      });
      break;
    }

    case 'aki_sakura': {
      let freshActor = { ...getFighter(state, fighterId) };
      const clearedCount =
        freshActor.bleedStacks +
        freshActor.poisonStacks +
        freshActor.timedModifiers.filter(
          (m) =>
            m.type === 'speed_debuff' ||
            m.type === 'heal_reduction' ||
            m.type === 'demon_grasp' ||
            m.type === 'wet'
        ).length;

      freshActor.bleedStacks = 0;
      freshActor.poisonStacks = 0;
      freshActor.karmaAttackCurseActive = false;
      freshActor.timedModifiers = freshActor.timedModifiers.filter(
        (m) =>
          m.type !== 'speed_debuff' &&
          m.type !== 'heal_reduction' &&
          m.type !== 'demon_grasp' &&
          m.type !== 'wet'
      );
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      extraActionGranted = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: clearedCount > 0 ? '淨化異常 · 再動+1' : '櫻花絢刃 · 再動+1',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 施展【櫻花絢刃】消除自身所有負面狀態，並獲得額外 1 次出牌機會！`,
        side,
        fighterId
      );
      break;
    }

    case 'aki_edge_release': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.stance = 'edge';
      freshActor.title = '居合斬少女 · 鋒刃';
      freshActor.hand = [];
      freshActor.deck = buildDeckFromSpecs(
        getEffectiveAkatsukiEdgeDeck(normalizeDifficulty(state.difficulty))
      );
      const fullMoonFree = isFullMoon(state.climate);
      if (fullMoonFree) {
        while (freshActor.hand.length < 4 && freshActor.deck.length > 0) {
          const drawn = freshActor.deck.shift();
          if (drawn) freshActor.hand.push(drawn);
        }
        extraActionGranted += 1;
      } else {
        triggeredStanceSwitch = true;
      }
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: fullMoonFree ? '滿月 · 鋒刃解放不耗次數' : '鋒刃解放！切換鋒刃牌組',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        fullMoonFree
          ? `🌕 「滿月」庇佑！${freshActor.name} 發動【鋒刃解放】不消耗出牌次數，立即換入「鋒刃」手牌繼續行動！`
          : `${freshActor.name} 發動【鋒刃解放】！清空手牌並切換為「鋒刃」牌組！`,
        side,
        fighterId
      );
      break;
    }

    case 'aki_full_moon': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * 1.25);
      const dealt = applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '圓月斬',
        effects,
        soundFlags,
      });

      if (dealt > 0 && !checkWinner(state)) {
        const healAmt = Math.round(dealt * 0.15);
        if (healAmt > 0) {
          applyHealing(state, fighterId, healAmt, '圓月斬吸血', effects);
        }

        const latestActor = { ...getFighter(state, fighterId) };
        if (latestActor.tenkoRecords.length > 0) {
          let recordedAny = false;
          latestActor.tenkoRecords = latestActor.tenkoRecords.map((rec) => {
            if (rec.hitsRemaining > 0) {
              recordedAny = true;
              return {
                ...rec,
                hitsRemaining: rec.hitsRemaining - 1,
                totalDamage: rec.totalDamage + dealt,
              };
            }
            return rec;
          });
          setFighter(state, fighterId, latestActor);
          if (recordedAny) {
            effects.push({
              id: nextUid('fx'),
              fighterId,
              side,
              text: `天合蓄傷 +${dealt}`,
              tone: 'buff',
            });
          }
        }
      }
      break;
    }

    case 'aki_chasing_flash': {
      const freshActor = { ...getFighter(state, fighterId) };
      const rawDmg = Math.round(freshActor.atk * 0.7);
      const tenkoTotal = freshActor.tenkoRecords.reduce((sum, r) => sum + r.totalDamage, 0);
      freshActor.tenkoRecords = [];
      setFighter(state, fighterId, freshActor);

      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: rawDmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '逐烈閃',
        effects,
        soundFlags,
      });

      if (
        !checkWinner(state) &&
        tenkoTotal > 0 &&
        isFighterAlive(getFighter(state, resolvedTargetId))
      ) {
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 對 ${targetFighter.name} 釋放【天合】累計的圓月斬傷害（${tenkoTotal} 點）！`,
          side,
          fighterId
        );
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: tenkoTotal,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: '天合追擊',
          effects,
          soundFlags,
        });
      }

      if (!checkWinner(state) && isFighterAlive(getFighter(state, resolvedTargetId))) {
        const opp = { ...getFighter(state, resolvedTargetId) };
        opp.pendingFollowUps = [
          ...opp.pendingFollowUps,
          {
            id: nextUid('cf'),
            attackerId: fighterId,
            damage: rawDmg,
            label: '逐烈閃 追擊',
          },
        ];
        setFighter(state, resolvedTargetId, opp);
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: opp.side,
          text: `逐烈標記 (${rawDmg})`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${opp.name} 被【逐烈閃】標記，下次出牌後將再承受 ${rawDmg} 點等量傷害！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'aki_tenko': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.tenkoRecords = [
        ...freshActor.tenkoRecords,
        { id: nextUid('tenko'), hitsRemaining: 2, totalDamage: 0 },
      ];
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '天合蓄勢啟動',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 開啟【天合】，將紀錄接下來最多 2 次圓月斬的傷害並於下次「逐烈閃」釋放！`,
        side,
        fighterId
      );
      break;
    }

    case 'aki_shiniten': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.stance = 'shinai';
      freshActor.title = '居合斬少女 · 心合';
      freshActor.hand = [];
      freshActor.tenkoRecords = [];
      freshActor.deck = buildDeckFromSpecs(
        getEffectiveDeckSpec('akatsuki', normalizeDifficulty(state.difficulty))
      );
      const fullMoonFree = isFullMoon(state.climate);
      if (fullMoonFree) {
        while (freshActor.hand.length < 4 && freshActor.deck.length > 0) {
          const drawn = freshActor.deck.shift();
          if (drawn) freshActor.hand.push(drawn);
        }
        extraActionGranted += 1;
      } else {
        triggeredStanceSwitch = true;
      }
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: fullMoonFree ? '滿月 · 心一合天不耗次數' : '心一合天！切換心合牌組',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        fullMoonFree
          ? `🌕 「滿月」庇佑！${freshActor.name} 施展【心一合天】不消耗出牌次數，立即換入「心合」手牌繼續行動！`
          : `${freshActor.name} 施展【心一合天】！清空手牌並切換回「心合」牌組！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 蒼鐵 (Sotetsu) ──────────
    case 'sot_cleave': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk + freshActor.armor * 0.5);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '裂地斬',
        effects,
        soundFlags,
      });
      break;
    }

    case 'sot_ironwall': {
      let freshActor = { ...getFighter(state, fighterId) };
      const armorGain = isRainClimate(state.climate) ? Math.round((18 * 9) / 8) : 18;
      freshActor.timedModifiers.push({
        id: nextUid('arm'),
        label: '鐵壁姿態',
        type: 'armor',
        amount: armorGain,
        roundsRemaining: 2,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `護甲 +${armorGain}`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 架起【鐵壁姿態】，獲得 ${armorGain} 點護甲${
          isRainClimate(state.climate) ? '（降雨增幅 +12.5%）' : ''
        }（目前護甲 ${freshActor.armor}）。`,
        side,
        fighterId
      );
      break;
    }

    case 'sot_crush': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * (4 / 5));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '重鎚壓制',
        effects,
        soundFlags,
      });
      if (
        !checkWinner(state) &&
        isFighterAlive(getFighter(state, resolvedTargetId)) &&
        !blockIfDebuffImmune(state, resolvedTargetId, '重鎚減速', effects)
      ) {
        let opp = { ...getFighter(state, resolvedTargetId) };
        opp.timedModifiers.push({
          id: nextUid('slow'),
          label: '重鎚減速',
          type: 'speed_debuff',
          amount: 4,
          roundsRemaining: 2,
        });
        opp = recalculateStats(opp, state.climate);
        setFighter(state, resolvedTargetId, opp);
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: opp.side,
          text: '速度 -4',
          tone: 'speedDown',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${opp.name} 受到震懾，速度降低 4（目前速度 ${opp.speed}）。`,
          side,
          fighterId
        );
        triggerKarmaEyeForEye(
          state,
          resolvedTargetId,
          { kind: 'speed_debuff', amount: 4, label: '重鎚減速', roundsRemaining: 2 },
          effects
        );
      }
      break;
    }

    case 'sot_charge': {
      let freshActor = { ...getFighter(state, fighterId) };
      const dmg = Math.round(freshActor.atk * (6 / 5));
      const armorGain = isRainClimate(state.climate) ? Math.round((10 * 9) / 8) : 10;
      freshActor.timedModifiers.push({
        id: nextUid('arm'),
        label: '破陣護甲',
        type: 'armor',
        amount: armorGain,
        roundsRemaining: 2,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `護甲 +${armorGain}`,
        tone: 'buff',
      });

      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '破陣衝鋒',
        effects,
        soundFlags,
      });
      break;
    }

    case 'sot_warspirit': {
      let freshActor = { ...getFighter(state, fighterId) };
      freshActor.baseAtk += 8;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      extraActionGranted = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '攻擊 +8 · 再動+1',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 攻擊力永久提高 8（目前 ${freshActor.atk}），並可再出一張牌！`,
        side,
        fighterId
      );
      break;
    }

    case 'sot_mountain': {
      let freshActor = { ...getFighter(state, fighterId) };
      const armorBeforeClear = freshActor.armor;
      const dmg = Math.round(freshActor.armor * 3 + freshActor.atk);
      freshActor.timedModifiers = freshActor.timedModifiers.filter((m) => m.type !== 'armor');
      freshActor.baseArmorClearedThisRound = true;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '泰山壓頂',
        effects,
        soundFlags,
      });

      if (armorBeforeClear > 0 && !checkWinner(state)) {
        applySotetsuArmorLossHeal(state, fighterId, armorBeforeClear, effects);
      }
      break;
    }

    // ────────── 影月 (Kagetsuki) ──────────
    case 'kag_twin_slash': {
      const freshActor = getFighter(state, fighterId);
      const hitDmg = Math.round(freshActor.atk * 0.5);
      let totalBleedAdded = 0;
      for (let i = 0; i < 2; i++) {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, resolvedTargetId))) break;
        const dealt = applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: hitDmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: `疾風雙斬 第${i + 1}擊`,
          effects,
          soundFlags,
        });
        if (
          !checkWinner(state) &&
          dealt > 0 &&
          isFighterAlive(getFighter(state, resolvedTargetId)) &&
          !blockIfDebuffImmune(state, resolvedTargetId, '流血', effects)
        ) {
          const opp = { ...getFighter(state, resolvedTargetId) };
          const prevBleed = opp.bleedStacks;
          opp.bleedStacks = Math.min(8, opp.bleedStacks + 1);
          const added = opp.bleedStacks - prevBleed;
          if (added > 0) {
            totalBleedAdded += added;
          }
          setFighter(state, resolvedTargetId, opp);
        }
      }
      if (!checkWinner(state) && totalBleedAdded > 0 && isFighterAlive(getFighter(state, resolvedTargetId))) {
        const oppNow = getFighter(state, resolvedTargetId);
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: oppNow.side,
          text: `流血+${totalBleedAdded}`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 的【疾風雙斬】為 ${oppNow.name} 附加 ${totalBleedAdded} 層「流血」（目前流血 ${oppNow.bleedStacks} 層）！`,
          side,
          fighterId
        );
        triggerKarmaEyeForEye(
          state,
          resolvedTargetId,
          { kind: 'bleed', amount: totalBleedAdded },
          effects
        );
      }
      break;
    }

    case 'kag_shadowstep': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.pendingSpeedBuffs = [
        ...freshActor.pendingSpeedBuffs,
        { label: '影步加速', amount: 3 },
      ];
      setFighter(state, fighterId, freshActor);

      effects.push({ id: nextUid('fx'), fighterId, side, text: '下回合速度 +3', tone: 'buff' });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 施展【影步】，下回合速度提高 3 點（持續 2 回合）。`,
        side,
        fighterId
      );
      break;
    }

    case 'kag_kunai': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * (2 / 3));
      const dealt = applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '淬毒苦無',
        effects,
        soundFlags,
      });
      if (
        !checkWinner(state) &&
        dealt > 0 &&
        isFighterAlive(getFighter(state, resolvedTargetId)) &&
        !blockIfDebuffImmune(state, resolvedTargetId, '劇毒', effects)
      ) {
        let opp = { ...getFighter(state, resolvedTargetId) };
        const prevPoison = opp.poisonStacks;
        opp.poisonStacks = Math.min(8, opp.poisonStacks + 2);
        const added = opp.poisonStacks - prevPoison;
        opp = recalculateStats(opp, state.climate);
        setFighter(state, resolvedTargetId, opp);
        if (added > 0) {
          effects.push({
            id: nextUid('fx'),
            fighterId: resolvedTargetId,
            side: opp.side,
            text: `劇毒+${added}`,
            tone: 'debuff',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `${freshActor.name} 的【淬毒苦無】為 ${opp.name} 附加 ${added} 層「劇毒」（目前劇毒 ${opp.poisonStacks} 層）！`,
            side,
            fighterId
          );
          triggerKarmaEyeForEye(
            state,
            resolvedTargetId,
            { kind: 'poison', amount: added },
            effects
          );
        }
      }
      break;
    }

    case 'kag_ambush': {
      const freshActor = getFighter(state, fighterId);
      const opp = getFighter(state, resolvedTargetId);
      const isFaster = freshActor.speed > opp.speed;
      const dmg = Math.round(freshActor.atk * (isFaster ? 1.5 : 1));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: isFaster ? '暗襲 (高速暴擊 1.5×)' : '暗襲',
        effects,
        soundFlags,
      });
      break;
    }

    case 'kag_mist': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.dodgeStacks += 1;
      setFighter(state, fighterId, freshActor);
      extraActionGranted = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '絕對閃避 · 再動+1',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 施展【霧隱】獲得 1 次絕對閃避，並可再出一張牌！`,
        side,
        fighterId
      );
      break;
    }

    case 'kag_shunpo': {
      const freshActor = getFighter(state, fighterId);
      let opp = { ...getFighter(state, resolvedTargetId) };
      const totalStacks = opp.bleedStacks + opp.poisonStacks;
      const detonateDmg = Math.round(totalStacks * 24);
      const baseDmg = Math.round(freshActor.atk);

      opp.bleedStacks = 0;
      opp.poisonStacks = 0;
      opp = recalculateStats(opp, state.climate);
      setFighter(state, resolvedTargetId, opp);

      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: baseDmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '地獄門',
        effects,
        soundFlags,
      });

      if (
        !checkWinner(state) &&
        detonateDmg > 0 &&
        isFighterAlive(getFighter(state, resolvedTargetId))
      ) {
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: detonateDmg,
          ignoreArmor: true,
          canTriggerReflect: true,
          isDirectAttack: false,
          allowSummonOverflow: true,
          label: `地獄門 引爆 ${totalStacks} 層異常`,
          effects,
          soundFlags,
        });
      }
      break;
    }

    // ────────── 海莉 (Idiyas) ──────────
    case 'idy_white_shadow': {
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '無效果',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        `${actor.name} 單獨打出【白影流光萬破敵】，未產生任何效果。`,
        side,
        fighterId
      );
      break;
    }

    case 'idy_lance': {
      let freshActor = { ...getFighter(state, fighterId) };
      const dmg = Math.round(freshActor.atk);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: true,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '聖槍戳刺',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        freshActor = { ...getFighter(state, fighterId) };
        freshActor.timedModifiers.push({
          id: nextUid('dr'),
          label: '聖槍減傷',
          type: 'damage_reduction',
          amount: 7,
          roundsRemaining: 2,
        });
        freshActor = recalculateStats(freshActor, state.climate);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '減傷 +7% (2回合)',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 獲得 2 回合的 7% 傷害減免。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'idy_prayer': {
      const allyTarget = getFighter(state, resolvedAllyTargetId);
      const missingHp = Math.max(0, allyTarget.maxHp - allyTarget.hp);
      const healAmt = Math.round(missingHp * 0.15);
      if (healAmt > 0) {
        applyHealing(state, resolvedAllyTargetId, healAmt, '祈禱', effects, false, false, fighterId);
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedAllyTargetId,
          side: allyTarget.side,
          text: '生命已滿',
          tone: 'heal',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${actor.name} 對 ${resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name} 施展【祈禱】，目標生命值已滿。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'idy_supplication': {
      let allyTarget = { ...getFighter(state, resolvedAllyTargetId) };
      allyTarget.bleedStacks = 0;
      allyTarget.poisonStacks = 0;
      allyTarget.karmaAttackCurseActive = false;
      allyTarget.timedModifiers = allyTarget.timedModifiers.filter(
        (m) =>
          m.type !== 'speed_debuff' &&
          m.type !== 'heal_reduction' &&
          m.type !== 'demon_grasp' &&
          m.type !== 'wet'
      );
      allyTarget = recalculateStats(allyTarget, state.climate);
      setFighter(state, resolvedAllyTargetId, allyTarget);
      effects.push({
        id: nextUid('fx'),
        fighterId: resolvedAllyTargetId,
        side: allyTarget.side,
        text: '淨化所有負面狀態',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${actor.name} 對 ${resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name} 施展【禱告】，移除所有負面效果！`,
        side,
        fighterId
      );
      break;
    }

    case 'idy_shield_bash': {
      let freshActor = { ...getFighter(state, fighterId) };
      const dmg = Math.round(freshActor.atk);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: true,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '剛盾撞擊',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        freshActor = { ...getFighter(state, fighterId) };
        freshActor.halfDamageShieldStacks += 1;
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '下次受傷減半',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 架起聖盾，下一次受到的傷害將降低 50%！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'idy_miracle': {
      const freshActor = { ...getFighter(state, fighterId) };
      const removed = freshActor.hand.splice(0, freshActor.hand.length);
      freshActor.deck.push(...removed);
      const whiteSpec = CHARACTERS.idiyas.deckSpec.find((c) => c.id === 'idy_white_shadow');
      if (whiteSpec) {
        const added: CardInstance[] = [];
        while (added.length < 4) {
          const deckIdx = freshActor.deck.findIndex((c) => c.defId === 'idy_white_shadow');
          if (deckIdx !== -1) {
            const [existing] = freshActor.deck.splice(deckIdx, 1);
            added.push(existing);
          } else {
            added.push({
              uid: nextUid(whiteSpec.id),
              defId: whiteSpec.id,
              name: whiteSpec.name,
              category: whiteSpec.category,
              summary: whiteSpec.summary,
              briefDescription: whiteSpec.briefDescription,
              description: whiteSpec.description,
              traitLabel: whiteSpec.traitLabel,
            });
          }
        }
        freshActor.hand.push(...added);
      }
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '奇蹟降臨！',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 詠唱【奇蹟】，移除所有手牌並將 4 張【白影流光萬破敵】加入手牌！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 恩達拉特 (Endarat - 騎士 & 地獄) ──────────
    case 'end_dark_charge': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk / 3);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '暗夜衝鋒',
        effects,
        soundFlags,
      });
      if (
        !checkWinner(state) &&
        isFighterAlive(getFighter(state, resolvedTargetId)) &&
        !blockIfDebuffImmune(state, resolvedTargetId, '暗夜降療', effects)
      ) {
        const opp = { ...getFighter(state, resolvedTargetId) };
        opp.timedModifiers.push({
          id: nextUid('hred'),
          label: '暗夜降療',
          type: 'heal_reduction',
          amount: 35,
          roundsRemaining: 2,
        });
        setFighter(state, resolvedTargetId, opp);
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: opp.side,
          text: '回復降低 35%',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${opp.name} 受到暗夜詛咒，生命回復效果降低 35%（持續 2 回合）。`,
          side,
          fighterId
        );
        triggerKarmaEyeForEye(
          state,
          resolvedTargetId,
          { kind: 'heal_reduction', amount: 35, label: '暗夜降療', roundsRemaining: 2 },
          effects
        );
      }
      break;
    }

    case 'end_night_slash': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk / 3);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '夜幕斬',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        applyHealing(state, fighterId, 24, '夜幕斬', effects);
      }
      break;
    }

    case 'end_march': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.marchStacks += 1;
      setFighter(state, fighterId, freshActor);
      extraActionGranted = 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `行軍(+3速) · 再動+1`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 發動【行軍】，下次造成傷害後自身速度提高 3 點（持續 2 回合），並可立即再出一張牌！`,
        side,
        fighterId
      );
      break;
    }

    case 'end_high_speed_assassinate': {
      let freshActor = { ...getFighter(state, fighterId) };
      const speedBonus = (freshActor.speed - 40) * 7;
      const dmg = Math.max(0, Math.round(freshActor.atk * 1.5 + speedBonus));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '高速刺殺',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        freshActor = { ...getFighter(state, fighterId) };
        const prevSpeedBeforeReset = freshActor.speed;
        freshActor.timedModifiers = freshActor.timedModifiers.filter(
          (m) => m.type !== 'speed_buff' && m.type !== 'speed_debuff'
        );
        freshActor.baseSpeed = 37;
        freshActor = recalculateStats(freshActor, state.climate);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '速度重置為 37',
          tone:
            freshActor.speed > prevSpeedBeforeReset
              ? 'speedUp'
              : freshActor.speed < prevSpeedBeforeReset
                ? 'speedDown'
                : 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 透過【高速刺殺】將自身速度重置為 37 點！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'end_maneuver': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.timedModifiers.push({
        id: nextUid('man'),
        label: '縱橫捭闔',
        type: 'maneuver',
        amount: 1,
        roundsRemaining: 2,
      });
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '縱橫捭闔 (2回合)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 施展【縱橫捭闔】：2 回合內敵方每出一張牌，將恢復自身當前 5% 最大生命值！`,
        side,
        fighterId
      );
      break;
    }

    case 'end_fall': {
      const freshActor = { ...getFighter(state, fighterId) };
      const selfFallLoss = Math.max(0, freshActor.hp);
      freshActor.hp -= 9999;
      if (selfFallLoss > 0) {
        freshActor.stats = {
          ...freshActor.stats,
          totalDamageTaken: (freshActor.stats.totalDamageTaken ?? 0) + selfFallLoss,
        };
      }
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '-9999 墮落！',
        tone: 'trueDamage',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `${freshActor.name} 打出【墮落】，扣減自身 9999 點生命！`,
        side,
        fighterId
      );
      checkAndTriggerEndaratDismount(state, fighterId, effects, soundFlags);
      break;
    }

    case 'end_hell_cleave': {
      const freshActor = getFighter(state, fighterId);
      const opp = getFighter(state, resolvedTargetId);
      const dmg = Math.round(freshActor.atk * 1.25);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '地獄劈砍',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, resolvedTargetId))) {
        const bonusTrueDmg = Math.round(opp.maxHp * 0.1);
        if (bonusTrueDmg > 0) {
          applyDamageInstance({
            state,
            attackerId: fighterId,
            targetId: resolvedTargetId,
            rawDamage: bonusTrueDmg,
            ignoreArmor: true,
            canTriggerReflect: true,
            isDirectAttack: false,
            allowSummonOverflow: true,
            label: '地獄劈砍 破甲斬',
            effects,
            soundFlags,
          });
        }
      }
      break;
    }

    case 'end_demon_grasp': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk / 3);
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '惡魔之握',
        effects,
        soundFlags,
      });
      if (
        !checkWinner(state) &&
        isFighterAlive(getFighter(state, resolvedTargetId)) &&
        !blockIfDebuffImmune(state, resolvedTargetId, '惡魔之握', effects)
      ) {
        const opp = { ...getFighter(state, resolvedTargetId) };
        opp.timedModifiers.push({
          id: nextUid('dg'),
          label: '惡魔之握',
          type: 'demon_grasp',
          amount: 2,
          roundsRemaining: 99,
          sourceId: fighterId,
        });
        setFighter(state, resolvedTargetId, opp);
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: opp.side,
          text: '種下惡魔之握',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${opp.name} 被【惡魔之握】鎖定，之後每次出牌速度都會降低 2 點！`,
          side,
          fighterId
        );
        triggerKarmaEyeForEye(
          state,
          resolvedTargetId,
          { kind: 'demon_grasp', amount: 2, roundsRemaining: 99 },
          effects
        );
      }
      break;
    }

    case 'end_claim_life': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.timedModifiers.push({
        id: nextUid('cl'),
        label: '索命',
        type: 'claim_life',
        amount: 65,
        roundsRemaining: 2,
      });
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '索命反彈 65% (2回合)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 開啟【索命】：接下來 2 回合內會反彈受到傷害的 65%！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 卡拉維 (Calaway) ──────────
    case 'cal_aim': {
      const freshActor = { ...getFighter(state, fighterId) };
      const prev = freshActor.eagleEyeStacks;
      freshActor.eagleEyeStacks = Math.min(3, prev + 1);
      const gained = freshActor.eagleEyeStacks - prev;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text:
          gained <= 0
            ? '鷹眼已達上限 (3/3)'
            : `鷹眼 +${gained} (${freshActor.eagleEyeStacks}/3)`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 使用【瞄準】，${
          gained <= 0
            ? '「鷹眼」已達上限 3 層'
            : `獲得 ${gained} 層「鷹眼」（目前 ${freshActor.eagleEyeStacks}/3 層）`
        }。`,
        side,
        fighterId
      );
      const healAmt = Math.round(freshActor.maxHp * 0.05);
      applyHealing(state, fighterId, healAmt, '瞄準', effects);
      break;
    }

    case 'cal_reload': {
      let freshActor = { ...getFighter(state, fighterId) };
      const prev = freshActor.rapidFireStacks;
      freshActor.rapidFireStacks = Math.min(3, prev + 1);
      const gained = freshActor.rapidFireStacks - prev;
      freshActor.timedModifiers.push({
        id: nextUid('relspd'),
        label: '填彈加速',
        type: 'speed_buff',
        amount: 1,
        roundsRemaining: 3,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text:
          gained <= 0
            ? '連射已滿(3/3) · 速+1'
            : `連射 +${gained} (${freshActor.rapidFireStacks}/3) · 速+1`,
        tone: 'speedUp',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 完成【填彈】，${
          gained <= 0
            ? '「連射」已達上限 3 層'
            : `獲得 ${gained} 層「連射」（目前 ${freshActor.rapidFireStacks}/3 層）`
        }，速度提升 1（目前 ${freshActor.speed}，3 回合後解除）。`,
        side,
        fighterId
      );
      break;
    }

    case 'cal_fire': {
      const freshActor = { ...getFighter(state, fighterId) };
      const shots = freshActor.rapidFireStacks;
      const eagle = freshActor.eagleEyeStacks;
      const perShotDmg = eagle * 50;

      freshActor.eagleEyeStacks = 0;
      freshActor.rapidFireStacks = 0;
      setFighter(state, fighterId, freshActor);

      if (shots <= 0 || perShotDmg <= 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '空彈匣 · 無傷害',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 打出【開火】，但「連射」（${shots}）或「鷹眼」（${eagle}）不足，未造成傷害（已清空相關層數）。`,
          side,
          fighterId
        );
      } else {
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 扣下扳機對 ${targetFighter.name} 施展【開火】！發射 ${shots} 次「鷹眼(${eagle}) × 50 = ${perShotDmg}」點傷害並消耗所有鷹眼與填彈！`,
          side,
          fighterId
        );
        for (let i = 0; i < shots; i++) {
          if (checkWinner(state) || !isFighterAlive(getFighter(state, resolvedTargetId))) break;
          applyDamageInstance({
            state,
            attackerId: fighterId,
            targetId: resolvedTargetId,
            rawDamage: perShotDmg,
            ignoreArmor: false,
            canTriggerReflect: true,
            isDirectAttack: true,
            label: shots > 1 ? `開火 (${i + 1}/${shots})` : '開火',
            effects,
            soundFlags,
          });
        }
      }
      break;
    }

    case 'cal_gallop': {
      // 1. Remove up to 2 random debuffs from self
      let freshActor = { ...getFighter(state, fighterId) };
      type DebuffToken =
        | { kind: 'bleed'; label: string }
        | { kind: 'poison'; label: string }
        | { kind: 'mod'; id: string; label: string };
      const debuffPool: DebuffToken[] = [];
      if (freshActor.bleedStacks > 0) {
        debuffPool.push({ kind: 'bleed', label: `流血(${freshActor.bleedStacks}層)` });
      }
      if (freshActor.poisonStacks > 0) {
        debuffPool.push({ kind: 'poison', label: `劇毒(${freshActor.poisonStacks}層)` });
      }
      for (const m of freshActor.timedModifiers) {
        if (
          m.type === 'speed_debuff' ||
          m.type === 'heal_reduction' ||
          m.type === 'demon_grasp' ||
          m.type === 'wet'
        ) {
          debuffPool.push({ kind: 'mod', id: m.id, label: m.label });
        }
      }
      const removedDebuffs = shuffleArray(debuffPool).slice(0, 2);
      const removedModIds = new Set<string>();
      for (const item of removedDebuffs) {
        if (item.kind === 'bleed') {
          freshActor.bleedStacks = 0;
        } else if (item.kind === 'poison') {
          freshActor.poisonStacks = 0;
        } else removedModIds.add(item.id);
      }
      if (removedModIds.size > 0) {
        freshActor.timedModifiers = freshActor.timedModifiers.filter(
          (m) => !removedModIds.has(m.id)
        );
      }

      // 2. Grant +5 speed for 2 rounds
      freshActor.timedModifiers.push({
        id: nextUid('galspd'),
        label: '策馬加速',
        type: 'speed_buff',
        amount: 5,
        roundsRemaining: 2,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      // 3. Remove up to 2 random positive buffs from selected enemy target
      let opp = { ...getFighter(state, resolvedTargetId) };
      type BuffToken =
        | { kind: 'iai'; label: string }
        | { kind: 'halfShield'; label: string }
        | { kind: 'waterShield'; label: string }
        | { kind: 'weigo'; label: string }
        | { kind: 'dodge'; label: string }
        | { kind: 'march'; label: string }
        | { kind: 'eagleEye'; label: string }
        | { kind: 'rapidFire'; label: string }
        | { kind: 'meteor'; label: string }
        | { kind: 'pendingSpeed'; index: number; label: string }
        | { kind: 'tenko'; id: string; label: string }
        | { kind: 'blade'; id: string; label: string }
        | { kind: 'mod'; id: string; label: string };
      const buffPool: BuffToken[] = [];
      if (isFighterAlive(opp)) {
        for (let i = 0; i < opp.iaiParryStacks; i++) buffPool.push({ kind: 'iai', label: '居合閃' });
        for (let i = 0; i < opp.halfDamageShieldStacks; i++)
          buffPool.push({ kind: 'halfShield', label: '剛盾減半' });
        for (let i = 0; i < opp.liWaterShieldCharges; i++)
          buffPool.push({ kind: 'waterShield', label: '水袖藏刀' });
        for (let i = 0; i < opp.weigoStacks; i++) buffPool.push({ kind: 'weigo', label: '威合' });
        for (let i = 0; i < opp.dodgeStacks; i++)
          buffPool.push({ kind: 'dodge', label: '霧隱閃避' });
        for (let i = 0; i < opp.marchStacks; i++) buffPool.push({ kind: 'march', label: '行軍' });
        for (let i = 0; i < opp.eagleEyeStacks; i++)
          buffPool.push({ kind: 'eagleEye', label: '鷹眼' });
        for (let i = 0; i < opp.rapidFireStacks; i++)
          buffPool.push({ kind: 'rapidFire', label: '連射' });
        if (opp.ineMeteorRounds > 0) buffPool.push({ kind: 'meteor', label: '流星' });
        opp.pendingSpeedBuffs.forEach((b, index) =>
          buffPool.push({ kind: 'pendingSpeed', index, label: b.label })
        );
        opp.tenkoRecords.forEach((r) => buffPool.push({ kind: 'tenko', id: r.id, label: '天合' }));
        opp.bladeRecords.forEach((r) =>
          buffPool.push({ kind: 'blade', id: r.id, label: '刃閃無涯' })
        );
        for (const m of opp.timedModifiers) {
          if (
            m.type === 'armor' ||
            m.type === 'speed_buff' ||
            m.type === 'damage_reduction' ||
            m.type === 'maneuver' ||
            m.type === 'claim_life' ||
            m.type === 'atk_pct_buff' ||
            m.type === 'atk_buff' ||
            m.type === 'li_heal_boost'
          ) {
            buffPool.push({ kind: 'mod', id: m.id, label: m.label });
          }
        }
      }

      const removedBuffs = shuffleArray(buffPool).slice(0, 2);
      const oppRemovedModIds = new Set<string>();
      const oppRemovedPendingIdx = new Set<number>();
      const oppRemovedTenkoIds = new Set<string>();
      const oppRemovedBladeIds = new Set<string>();
      for (const item of removedBuffs) {
        if (item.kind === 'iai') opp.iaiParryStacks = Math.max(0, opp.iaiParryStacks - 1);
        else if (item.kind === 'halfShield')
          opp.halfDamageShieldStacks = Math.max(0, opp.halfDamageShieldStacks - 1);
        else if (item.kind === 'waterShield')
          opp.liWaterShieldCharges = Math.max(0, opp.liWaterShieldCharges - 1);
        else if (item.kind === 'weigo') opp.weigoStacks = Math.max(0, opp.weigoStacks - 1);
        else if (item.kind === 'dodge') opp.dodgeStacks = Math.max(0, opp.dodgeStacks - 1);
        else if (item.kind === 'march') opp.marchStacks = Math.max(0, opp.marchStacks - 1);
        else if (item.kind === 'eagleEye')
          opp.eagleEyeStacks = Math.max(0, opp.eagleEyeStacks - 1);
        else if (item.kind === 'rapidFire')
          opp.rapidFireStacks = Math.max(0, opp.rapidFireStacks - 1);
        else if (item.kind === 'meteor') opp.ineMeteorRounds = 0;
        else if (item.kind === 'pendingSpeed') oppRemovedPendingIdx.add(item.index);
        else if (item.kind === 'tenko') oppRemovedTenkoIds.add(item.id);
        else if (item.kind === 'blade') oppRemovedBladeIds.add(item.id);
        else oppRemovedModIds.add(item.id);
      }
      if (oppRemovedPendingIdx.size > 0) {
        opp.pendingSpeedBuffs = opp.pendingSpeedBuffs.filter(
          (_, idx) => !oppRemovedPendingIdx.has(idx)
        );
      }
      if (oppRemovedTenkoIds.size > 0) {
        opp.tenkoRecords = opp.tenkoRecords.filter((r) => !oppRemovedTenkoIds.has(r.id));
      }
      if (oppRemovedBladeIds.size > 0) {
        opp.bladeRecords = opp.bladeRecords.filter((r) => !oppRemovedBladeIds.has(r.id));
      }
      if (oppRemovedModIds.size > 0) {
        opp.timedModifiers = opp.timedModifiers.filter((m) => !oppRemovedModIds.has(m.id));
      }
      const oppArmorBeforeDispel = opp.armor;
      opp = recalculateStats(opp, state.climate);
      setFighter(state, resolvedTargetId, opp);
      if (opp.charId === 'sotetsu' && oppArmorBeforeDispel > opp.armor) {
        applySotetsuArmorLossHeal(
          state,
          resolvedTargetId,
          oppArmorBeforeDispel - opp.armor,
          effects
        );
      }

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `速度 +5${removedDebuffs.length > 0 ? ` · 解${removedDebuffs.length}負面` : ''}`,
        tone: 'speedUp',
      });
      if (removedBuffs.length > 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId: resolvedTargetId,
          side: opp.side,
          text: `驅散 ${removedBuffs.length} 項增益`,
          tone: 'debuff',
        });
      }
      const debuffText =
        removedDebuffs.length > 0
          ? `、移除自身負面（${removedDebuffs.map((d) => d.label).join('、')}）`
          : '';
      const buffText =
        removedBuffs.length > 0
          ? `、並移除 ${opp.name} 正面效果（${removedBuffs.map((b) => b.label).join('、')}）`
          : '';
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 發動【策馬奔馳】：速度提升 5（目前 ${freshActor.speed}，持續 2 回合）${debuffText}${buffText}！`,
        side,
        fighterId
      );
      break;
    }

    case 'cal_life_and_death': {
      const freshActor = { ...getFighter(state, fighterId) };
      if (freshActor.hp > (freshActor.maxHp * 2) / 3) {
        freshActor.eagleEyeStacks = Math.min(3, freshActor.eagleEyeStacks + 1);
        freshActor.rapidFireStacks = Math.min(3, freshActor.rapidFireStacks + 1);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `鷹眼${freshActor.eagleEyeStacks}/3 · 連射${freshActor.rapidFireStacks}/3`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 發動【生死交關】（生命高於 67%），獲得「鷹眼」與「填彈」各 1 層（目前 ${freshActor.eagleEyeStacks}/3、${freshActor.rapidFireStacks}/3）！`,
          side,
          fighterId
        );
      } else if (freshActor.hp >= freshActor.maxHp / 3) {
        freshActor.eagleEyeStacks = Math.min(3, freshActor.eagleEyeStacks + 2);
        freshActor.rapidFireStacks = Math.min(3, freshActor.rapidFireStacks + 2);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `鷹眼${freshActor.eagleEyeStacks}/3 · 連射${freshActor.rapidFireStacks}/3`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 發動【生死交關】（生命介於 33%~67%），獲得「鷹眼」與「填彈」各 2 層（目前 ${freshActor.eagleEyeStacks}/3、${freshActor.rapidFireStacks}/3）！`,
          side,
          fighterId
        );
      } else {
        const healAmt = Math.round(freshActor.maxHp / 5);
        applyHealing(state, fighterId, healAmt, '生死交關', effects);
      }
      break;
    }

    case 'cal_lucky_shot': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.eagleEyeStacks = Math.min(3, freshActor.eagleEyeStacks + 3);
      freshActor.rapidFireStacks = Math.min(3, freshActor.rapidFireStacks + 3);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `鷹眼${freshActor.eagleEyeStacks}/3 · 連射${freshActor.rapidFireStacks}/3！`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 施展【傳奇槍手的好運】，獲得「鷹眼」與「填彈」各 3 層（目前 ${freshActor.eagleEyeStacks}/3、${freshActor.rapidFireStacks}/3）！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 禹玉晨 (Yuyuchen) ──────────
    case 'yuy_eternal_duel': {
      const freshActor = getFighter(state, fighterId);
      if (freshActor.timeRotationStacks >= 3) {
        consumeTimeRotation(3);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '消耗3層時空 · 全敵8%傷',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `⏳ ${freshActor.name} 施展【永恆殊死】消耗 3 層「輪轉時空」，改為對敵方全體造成各自 8% 最大生命值的傷害（對副將的傷害無法被先鋒承擔）！`,
          side,
          fighterId
        );
        const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
        for (const enemy of livingEnemies) {
          if (checkWinner(state) || !isFighterTargetable(getFighter(state, enemy.id))) continue;
          const dmg = Math.round(enemy.maxHp * 0.08);
          if (dmg > 0) {
            applyDamageInstance({
              state,
              attackerId: fighterId,
              targetId: enemy.id,
              rawDamage: dmg,
              ignoreArmor: false,
              canTriggerReflect: true,
              isDirectAttack: true,
              isAoe: true,
              skipVanguardShare: true,
              label: '永恆殊死 (時空全體 8%)',
              effects,
              soundFlags,
            });
          }
        }
      } else {
        const opp = getFighter(state, resolvedTargetId);
        const baseDmg = Math.round(opp.maxHp * 0.06);
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: baseDmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          skipVanguardShare: true,
          label: '永恆殊死',
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'yuy_quadrant_seal': {
      let freshActor = { ...getFighter(state, fighterId) };
      if (freshActor.timeRotationStacks >= 5) {
        const stacks = freshActor.timeRotationStacks;
        consumeTimeRotation(stacks);
        const latestActor = getFighter(state, fighterId);
        const missingHp = Math.max(0, latestActor.maxHp - latestActor.hp);
        const healAmt = Math.round(missingHp * ((stacks * 7) / 200));
        if (healAmt > 0) {
          applyHealing(state, fighterId, healAmt, '象限幽閉', effects);
        } else {
          effects.push({
            id: nextUid('fx'),
            fighterId,
            side,
            text: `消耗${stacks}層 · 生命已滿`,
            tone: 'heal',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `${latestActor.name} 發動【象限幽閉】消耗 ${stacks} 層輪轉時空，目標生命值已滿。`,
            side,
            fighterId
          );
        }
      } else {
        freshActor.timeRotationStacks += 2;
        freshActor = recalculateStats(freshActor, state.climate);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `輪轉時空 +2 (${freshActor.timeRotationStacks})`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 施展【象限幽閉】，獲得 2 層「輪轉時空」（目前 ${freshActor.timeRotationStacks} 層）！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'yuy_abstract': {
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      for (const enemy of livingEnemies) {
        if (checkWinner(state) || !isFighterTargetable(getFighter(state, enemy.id))) continue;
        const dmg = Math.round(enemy.maxHp * 0.02);
        if (dmg > 0) {
          applyDamageInstance({
            state,
            attackerId: fighterId,
            targetId: enemy.id,
            rawDamage: dmg,
            ignoreArmor: false,
            canTriggerReflect: true,
            isDirectAttack: true,
            isAoe: true,
            label: '抽象文譯',
            effects,
            soundFlags,
          });
        }
      }
      if (!checkWinner(state) && state.format === '2v2' && getTargetableTeamFighters(state, oppSide).length === 2) {
        const oppIds = getTeamFighterIds(oppSide, state.format);
        const e0 = { ...getFighter(state, oppIds[0]) };
        const e1 = { ...getFighter(state, oppIds[1]) };
        const nextSlot0: 0 | 1 = e0.slot === 0 ? 1 : 0;
        const nextSlot1: 0 | 1 = nextSlot0 === 0 ? 1 : 0;
        e0.slot = nextSlot0;
        e1.slot = nextSlot1;
        setFighter(state, oppIds[0], e0);
        setFighter(state, oppIds[1], e1);
        syncSelectedTargets(state);

        const newEnemyVanguard = e0.slot === 0 ? e0 : e1;
        const newEnemyDeputy = e0.slot === 1 ? e0 : e1;
        effects.push(
          {
            id: nextUid('fx'),
            fighterId: newEnemyVanguard.id,
            side: oppSide,
            text: '被對調為前鋒',
            tone: 'debuff',
          },
          {
            id: nextUid('fx'),
            fighterId: newEnemyDeputy.id,
            side: oppSide,
            text: '被對調為副將',
            tone: 'debuff',
          }
        );
        addLog(
          state.logs,
          state.round,
          'action',
          `🌀 ${actor.name} 施展【抽象文譯】，將敵方陣位對調：【${newEnemyVanguard.name}】移至前鋒、【${newEnemyDeputy.name}】退為副將！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'yuy_flash_strike': {
      const freshActor = getFighter(state, fighterId);
      let boosted = false;
      if (freshActor.timeRotationStacks >= 4) {
        consumeTimeRotation(4);
        boosted = true;
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '消耗4層 · 5段破時斬',
          tone: 'buff',
        });
      }
      for (let i = 0; i < 5; i++) {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, resolvedTargetId))) break;
        const oppNow = getFighter(state, resolvedTargetId);
        const hitDmg = boosted ? Math.round((18 + oppNow.maxHp * 0.035) * 0.8) : 9;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: hitDmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: boosted ? `閃瞬殤擊 (${i + 1}/5·時空強化)` : `閃瞬殤擊 (${i + 1}/5)`,
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'yuy_long_term': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.rememberPlayedCardsThisRound = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '後續出牌下回必抽',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 佈下【從長計議】，本回合後續打出的手牌必定會出現在下回合手牌中！`,
        side,
        fighterId
      );
      break;
    }

    case 'yuy_transcend': {
      let freshActor = { ...getFighter(state, fighterId) };
      const stacks = freshActor.timeRotationStacks;
      if (stacks > 0) {
        consumeTimeRotation(stacks);
        const drPct = Math.round(stacks * 12 * 0.34);
        freshActor = { ...getFighter(state, fighterId) };
        if (drPct > 0) {
          freshActor.timedModifiers.push({
            id: nextUid('yuy_dr'),
            label: '絕行三界減傷',
            type: 'damage_reduction',
            amount: drPct,
            roundsRemaining: 2,
          });
        }
        freshActor = recalculateStats(freshActor, state.climate);
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `絕行三界 減傷${drPct}%`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${freshActor.name} 施展【絕行三界】消耗 ${stacks} 層「輪轉時空」，在 2 回合內獲得 ${drPct}/100 的傷害減免！`,
          side,
          fighterId
        );
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '無時空層數可消耗',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 打出【絕行三界】，但身上沒有「輪轉時空」層數。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'yuy_infinite_realm': {
      let freshActor = { ...getFighter(state, fighterId) };
      freshActor.timeRotationStacks += 8;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `輪轉時空 +8 (${freshActor.timeRotationStacks})`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${freshActor.name} 展開【無境-時空次元】！立即獲得 8 層「輪轉時空」（目前 ${freshActor.timeRotationStacks} 層）！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 羅恩賽斯特 (Roencest) ──────────
    case 'shulk_monado_slash': {
      const freshActor = getFighter(state, fighterId);
      const baseDmg = freshActor.atk * (13 / 10);
      const dmg = freshActor.shulkSlashBoostActive
        ? Math.round(baseDmg * 1.35)
        : Math.round(baseDmg);
      const dealt = applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: freshActor.shulkSlashBoostActive ? '制裁 (殺+35%)' : '制裁',
        effects,
        soundFlags,
      });
      if (dealt > 0 && !checkWinner(state)) {
        const latestActor = { ...getFighter(state, fighterId) };
        const oppNow = { ...getFighter(state, resolvedTargetId) };
        if (latestActor.shulkStunCharges > 0 && isFighterAlive(oppNow)) {
          latestActor.shulkStunCharges -= 1;
          setFighter(state, fighterId, latestActor);
          if (!blockIfDebuffImmune(state, resolvedTargetId, '暈眩', effects)) {
            oppNow.stunSkipActions += 1;
            setFighter(state, resolvedTargetId, oppNow);
            effects.push({
              id: nextUid('fx'),
              fighterId: resolvedTargetId,
              side: oppNow.side,
              text: '暈眩！錯失1次出牌',
              tone: 'debuff',
            });
            addLog(
              state.logs,
              state.round,
              'action',
              `⚡ ${latestActor.name} 觸發【鎮】附魔效果！${oppNow.name} 被暈眩，將錯過一次出牌機會（本回合剩餘 ${latestActor.shulkStunCharges} 次）！`,
              side,
              fighterId
            );
            triggerKarmaEyeForEye(
              state,
              resolvedTargetId,
              { kind: 'stun', amount: 1 },
              effects
            );
          }
        }
      }
      break;
    }

    case 'shulk_speed': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.shulkPendingDoubleSpeed = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '突 · 下回合速度2×',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `💠 ${freshActor.name} 啟動秘式「突」，下一回合自身速度將翻倍（下回合必定不會抽到此牌）！`,
        side,
        fighterId
      );
      break;
    }

    case 'shulk_jump': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.shulkPendingFreeSwap = true;
      freshActor.shulkJumpDeputyCharges = state.format === '2v2' ? 2 : 0;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text:
          state.format === '1v1'
            ? '襲 · 下回前2次受擊30%閃避'
            : '襲 · 副將+20%×2 / 下回免耗換位',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        state.format === '1v1'
          ? `🕊️ ${freshActor.name} 啟動秘式「襲」，下一回合受到的前兩次攻擊皆有 30% 機率閃避（下回合必定不會抽到此牌）！`
          : `🕊️ ${freshActor.name} 啟動秘式「襲」，接下來 2 次朝對方副將出牌免除速度懲罰且傷害提升 20%，且下一回合我方可免費交換前鋒／副將（下回合必定不會抽到此牌）！`,
        side,
        fighterId
      );
      break;
    }

    case 'shulk_shield': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.shulkPendingShield = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '守 · 下回合3次減傷65%',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🛡️ ${freshActor.name} 啟動秘式「守」，下一回合受到的前三次傷害將降低 65%（下回合必定不會抽到此牌）！`,
        side,
        fighterId
      );
      break;
    }

    case 'shulk_buster': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.shulkPendingSlashBoost = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '殺 · 下回合制裁+35%',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${freshActor.name} 啟動秘式「殺」，下一回合所有「制裁」將額外造成 35% 傷害（下回合必定不會抽到此牌）！`,
        side,
        fighterId
      );
      break;
    }

    case 'shulk_smash': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.shulkPendingStun = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '鎮 · 下回合制裁附暈眩',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `💥 ${freshActor.name} 啟動秘式「鎮」，下一回合受到「制裁」攻擊的對手將被暈眩、錯過一次出牌機會（每回合限 1 次，下回合必定不會抽到此牌）！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 璃 (Li) ──────────
    case 'li_waterfall_slash': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * (4 / 5));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '瀑流斬',
        effects,
        soundFlags,
      });

      if (!checkWinner(state)) {
        // Boost self and living teammates' ATK by +2.5% (25/1000) for 2 rounds, stackable
        const livingAllies = getTargetableTeamFighters(state, side);
        for (const ally of livingAllies) {
          let updatedAlly = { ...getFighter(state, ally.id) };
          updatedAlly.timedModifiers = [
            ...updatedAlly.timedModifiers,
            {
              id: nextUid('atkpct'),
              label: '瀑流增攻',
              type: 'atk_pct_buff',
              amount: 2.5,
              roundsRemaining: 2,
            },
          ];
          updatedAlly = recalculateStats(updatedAlly, state.climate);
          setFighter(state, ally.id, updatedAlly);
          effects.push({
            id: nextUid('fx'),
            fighterId: ally.id,
            side: updatedAlly.side,
            text: '攻擊 +2.5% (2T)',
            tone: 'buff',
          });
        }

        // Inflict 1 stack of Wet「潮濕」for 2 rounds on target
        if (isFighterAlive(getFighter(state, resolvedTargetId))) {
          const oppName = getFighter(state, resolvedTargetId).name;
          const totalWet = addWetToFighter(state, resolvedTargetId, 1, '潮濕', 2, effects, {
            emitFx: true,
            triggerEyeForEye: true,
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `💧 ${freshActor.name} 施展【瀑流斬】，全隊攻擊提升 2.5%（持續 2 回合），並使 ${oppName} 附加 1 層「潮濕」（共 ${totalWet} 層）！`,
            side,
            fighterId
          );
        }
      }
      break;
    }

    case 'li_spring_flash': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * (75 / 100));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '汨源閃',
        effects,
        soundFlags,
      });

      if (!checkWinner(state) && isFighterAlive(getFighter(state, resolvedTargetId))) {
        const oppName = getFighter(state, resolvedTargetId).name;
        const totalWet = addWetToFighter(state, resolvedTargetId, 2, '潮濕', 2, effects, {
          emitFx: true,
          triggerEyeForEye: true,
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `💧 ${freshActor.name} 施展【汨源閃】，使 ${oppName} 附加 2 層「潮濕」（共 ${totalWet} 層，持續 2 回合）！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'li_water_sleeve': {
      let consumedWet = 0;
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      for (const enemy of livingEnemies) {
        const stacks = getWetStacks(enemy);
        if (stacks > 0) {
          consumedWet += stacks;
          const updatedEnemy = {
            ...getFighter(state, enemy.id),
            timedModifiers: getFighter(state, enemy.id).timedModifiers.filter(
              (m) => m.type !== 'wet'
            ),
          };
          setFighter(state, enemy.id, updatedEnemy);
          effects.push({
            id: nextUid('fx'),
            fighterId: enemy.id,
            side: updatedEnemy.side,
            text: `消耗潮濕 ×${stacks}`,
            tone: 'debuff',
          });
        }
      }

      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.liWaterShieldCharges = 3;
      setFighter(state, fighterId, freshActor);

      if (consumedWet > 0) {
        addWetToFighter(state, fighterId, consumedWet, '潮濕', 2, effects, {
          emitFx: false,
          triggerEyeForEye: false,
        });
      }

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text:
          consumedWet > 0
            ? `吸納潮濕 +${consumedWet} · 3次-40%`
            : '水袖藏刀 · 3次-40%',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🌊 ${freshActor.name} 施展【水袖藏刀】${
          consumedWet > 0
            ? `消除敵方全體共 ${consumedWet} 層「潮濕」並等量轉移至自身（持續 2 回合），`
            : ''
        }接下來受到的 3 次傷害減免 40%！`,
        side,
        fighterId
      );
      break;
    }

    case 'li_clear_spring': {
      let transferredWet = 0;
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      for (const enemy of livingEnemies) {
        const stacks = getWetStacks(enemy);
        if (stacks > 0) {
          transferredWet += stacks;
          const updatedEnemy = {
            ...getFighter(state, enemy.id),
            timedModifiers: getFighter(state, enemy.id).timedModifiers.filter(
              (m) => m.type !== 'wet'
            ),
          };
          setFighter(state, enemy.id, updatedEnemy);
          effects.push({
            id: nextUid('fx'),
            fighterId: enemy.id,
            side: updatedEnemy.side,
            text: `潮濕轉移 -${stacks}`,
            tone: 'debuff',
          });
        }
      }

      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.timedModifiers = [
        ...freshActor.timedModifiers,
        {
          id: nextUid('liheal'),
          label: '清泉增療',
          type: 'li_heal_boost',
          amount: 40,
          roundsRemaining: 2,
        },
      ];
      setFighter(state, fighterId, freshActor);
      if (transferredWet > 0) {
        addWetToFighter(state, fighterId, transferredWet, '潮濕', 2, effects, {
          emitFx: false,
          triggerEyeForEye: false,
        });
      }

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text:
          transferredWet > 0
            ? `吸納潮濕 +${transferredWet} · 增療+40%`
            : '清泉凝望 · 增療+40%',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `💧 ${freshActor.name} 施展【清泉凝望】，${
          transferredWet > 0
            ? `將對手身上共 ${transferredWet} 層「潮濕」轉移至自身（持續 2 回合），並`
            : ''
        }使被動回復提升 40%（持續 2 回合）！`,
        side,
        fighterId
      );
      break;
    }

    case 'li_wave_stride': {
      let freshActor = { ...getFighter(state, fighterId) };
      const selfWet = getWetStacks(freshActor);
      if (selfWet > 0) {
        freshActor.timedModifiers = freshActor.timedModifiers.filter((m) => m.type !== 'wet');
        const speedHeadroom = Math.max(0, 36 - freshActor.baseSpeed);
        const speedGain = Math.min(selfWet, speedHeadroom);
        const overflowStacks = Math.max(0, selfWet - speedGain);
        const healBoostPct = overflowStacks * 5;

        if (speedGain > 0) {
          freshActor.baseSpeed = Math.round((freshActor.baseSpeed + speedGain) * 100) / 100;
        }
        if (healBoostPct > 0) {
          freshActor.timedModifiers = [
            ...freshActor.timedModifiers,
            {
              id: nextUid('liheal'),
              label: '踏浪增療',
              type: 'li_heal_boost',
              amount: healBoostPct,
              roundsRemaining: 2,
            },
          ];
        }
        freshActor = recalculateStats(freshActor, state.climate);
        setFighter(state, fighterId, freshActor);

        if (speedGain > 0) {
          effects.push({
            id: nextUid('fx'),
            fighterId,
            side,
            text: `踏浪遠行 速度+${speedGain}`,
            tone: 'speedUp',
          });
        }
        if (healBoostPct > 0) {
          effects.push({
            id: nextUid('fx'),
            fighterId,
            side,
            text: `踏浪增療 +${healBoostPct}%`,
            tone: 'buff',
          });
        }
        const detailParts: string[] = [];
        if (speedGain > 0) {
          detailParts.push(`永久提升 ${speedGain} 點速度（目前基礎速度 ${freshActor.baseSpeed}，速度上限 36）`);
        }
        if (healBoostPct > 0) {
          detailParts.push(
            `溢出 ${overflowStacks} 層轉化為被動回復量 +${healBoostPct}%（持續 2 回合）`
          );
        }
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌊 ${freshActor.name} 施展【踏浪遠行】消耗自身 ${selfWet} 層「潮濕」，${detailParts.join('，並')}！`,
          side,
          fighterId
        );
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '自身無潮濕可消耗',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `${freshActor.name} 打出【踏浪遠行】，但自身並無「潮濕」層數可消耗。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'li_azure_silver_blade': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.round(freshActor.atk * (28 / 10));
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      soundFlags.heavy = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '清浪碧海斷銀刀！',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🌊 ${freshActor.name} 解放奧義【清浪碧海斷銀刀】，揮舞銀白大太刀斬向敵方全體並捲起 3 層「潮濕」！`,
        side,
        fighterId
      );
      for (const enemy of livingEnemies) {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, enemy.id))) continue;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: enemy.id,
          rawDamage: dmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          isAoe: true,
          label: '清浪碧海斷銀刀',
          effects,
          soundFlags,
        });
        if (!checkWinner(state) && isFighterAlive(getFighter(state, enemy.id))) {
          addWetToFighter(state, enemy.id, 3, '潮濕', 2, effects, {
            emitFx: true,
            triggerEyeForEye: true,
          });
        }
      }
      break;
    }

    // ────────── 業 (Karma) ──────────
    case 'karma_blood_debt': {
      const ally = getKarmaTeammate(state, fighterId);
      const storedDmg = Math.max(0, ally.lastCardDamageTaken);
      const karmaMult = getKarmaClimateMultiplier(state.climate);
      const bonusDmg = Math.round(storedDmg * 1.4 * karmaMult);
      const climateTag =
        karmaMult !== 1
          ? `（${getDayPhaseLabel(state.climate)}效 ${Math.round(karmaMult * 100)}%）`
          : '';
      if (bonusDmg > 0) {
        const updatedAlly = { ...getFighter(state, ally.id) };
        updatedAlly.karmaBloodDebtBonus += bonusDmg;
        setFighter(state, ally.id, updatedAlly);
        effects.push({
          id: nextUid('fx'),
          fighterId: ally.id,
          side: updatedAlly.side,
          text: `血債血償 +${bonusDmg}傷`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🩸 ${actor.name} 施展【血債血償】，將 ${updatedAlly.name} 上次所受卡牌傷害的 140%${climateTag}（+${bonusDmg} 點）附加於下次攻擊（累計 +${updatedAlly.karmaBloodDebtBonus} 點）！`,
          side,
          fighterId
        );
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId: ally.id,
          side: ally.side,
          text: '血債血償 · 尚無紀錄傷',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `${actor.name} 施展【血債血償】，但 ${ally.name} 尚未承受過對手卡牌傷害。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'karma_eye_for_eye': {
      const freshKarma = { ...getFighter(state, fighterId) };
      freshKarma.karmaEyeForEyeCharges += 1;
      setFighter(state, fighterId, freshKarma);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `以眼還眼 (${freshKarma.karmaEyeForEyeCharges}層)`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `👁️ ${freshKarma.name} 刻下【以眼還眼】（目前 ${freshKarma.karmaEyeForEyeCharges} 層），下次我方被附加負面狀態時將對隨機對手附加相同狀態！`,
        side,
        fighterId
      );
      break;
    }

    case 'karma_curse_ritual': {
      const ally = getKarmaTeammate(state, fighterId);
      const karmaMult = getKarmaClimateMultiplier(state.climate);
      const missingHp = Math.max(0, ally.maxHp - ally.hp);
      const healAmt = Math.round(missingHp * 0.17 * karmaMult);
      const pctLabel = +(17 * karmaMult).toFixed(1);
      const climateTag =
        karmaMult !== 1
          ? `（${getDayPhaseLabel(state.climate)}效 ${Math.round(karmaMult * 100)}%）`
          : '';
      if (healAmt > 0) {
        applyHealing(state, ally.id, healAmt, '詛咒儀式', effects, false, false, fighterId);
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId: ally.id,
          side: ally.side,
          text: '生命已滿',
          tone: 'heal',
        });
      }
      const updatedAlly = { ...getFighter(state, ally.id) };
      if (!blockIfDebuffImmune(state, ally.id, '詛咒易傷', effects)) {
        updatedAlly.karmaCurseVulnStacks += 1;
        setFighter(state, ally.id, updatedAlly);
        const totalVulnPct = +(updatedAlly.karmaCurseVulnStacks * 1.5).toFixed(1);
        effects.push({
          id: nextUid('fx'),
          fighterId: ally.id,
          side: updatedAlly.side,
          text: `詛咒易傷 +1.5% (共+${totalVulnPct}%)`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🩸 ${actor.name} 舉行【詛咒儀式】${climateTag}，為 ${updatedAlly.name} 恢復 ${pctLabel}% 已損生命${
            healAmt > 0 ? `（+${healAmt}）` : '（生命已滿）'
          }，但 ${updatedAlly.name} 受到傷害永久增加 1.5%（目前累計 +${totalVulnPct}%）！`,
          side,
          fighterId
        );
      } else {
        addLog(
          state.logs,
          state.round,
          'buff',
          `🩸 ${actor.name} 舉行【詛咒儀式】${climateTag}，為 ${updatedAlly.name} 恢復 ${pctLabel}% 已損生命${
            healAmt > 0 ? `（+${healAmt}）` : '（生命已滿）'
          }，且負面易傷已被【希望之種】免疫！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'karma_ominous_bones': {
      const ally = getKarmaTeammate(state, fighterId);
      const karmaMult = getKarmaClimateMultiplier(state.climate);
      const boneArmorGain = Math.max(1, Math.round(9 * karmaMult));
      const boneAtkPctGain = Math.round(9 * karmaMult * 10) / 10;
      const climateTag =
        karmaMult !== 1
          ? `（${getDayPhaseLabel(state.climate)}效 ${Math.round(karmaMult * 100)}%）`
          : '';
      let updatedAlly = { ...getFighter(state, ally.id) };
      updatedAlly.karmaBoneArmor += boneArmorGain;
      updatedAlly.karmaBoneAtkStacks += 1;
      updatedAlly.karmaBoneAtkPct = Math.round((updatedAlly.karmaBoneAtkPct + boneAtkPctGain) * 10) / 10;
      updatedAlly = recalculateStats(updatedAlly, state.climate);
      setFighter(state, ally.id, updatedAlly);
      effects.push({
        id: nextUid('fx'),
        fighterId: ally.id,
        side: updatedAlly.side,
        text: `不祥遺骨 +${boneArmorGain}甲 · 攻+${boneAtkPctGain}%`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🦴 ${actor.name} 施展【不祥遺骨】${climateTag}，使 ${updatedAlly.name} 獲得 ${boneArmorGain} 點護甲（目前護甲 ${updatedAlly.armor}，持續至下次被攻擊），並使攻擊力上升 ${boneAtkPctGain}%（目前攻擊 ${updatedAlly.atk}，持續至下次出牌）！`,
        side,
        fighterId
      );
      break;
    }

    case 'karma_evil_god_descent': {
      const ally = getKarmaTeammate(state, fighterId);
      const karmaMult = getKarmaClimateMultiplier(state.climate);
      const descentPct = Math.round(2 * karmaMult * 100) / 100;
      const climateTag =
        karmaMult !== 1
          ? `（${getDayPhaseLabel(state.climate)}效 ${Math.round(karmaMult * 100)}%）`
          : '';
      const updatedAlly = { ...getFighter(state, ally.id) };
      updatedAlly.timedModifiers = [
        ...updatedAlly.timedModifiers,
        {
          id: nextUid('kdesc'),
          label: '惡神降臨',
          type: 'karma_descent',
          amount: descentPct,
          roundsRemaining: 2,
        },
      ];
      setFighter(state, ally.id, updatedAlly);

      const updatedKarma = { ...getFighter(state, fighterId) };
      updatedKarma.karmaDescentLockPlays = 3;
      setFighter(state, fighterId, updatedKarma);
      soundFlags.heavy = true;

      effects.push({
        id: nextUid('fx'),
        fighterId: ally.id,
        side: updatedAlly.side,
        text: `惡神降臨 +${descentPct}%敵最大命 (2T)`,
        tone: 'buff',
      });
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '惡神降臨 · 3次封牌',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🖤 ${updatedKarma.name} 解放奧義【惡神降臨】${climateTag}！${updatedAlly.name} 接下來 2 回合造成的每次傷害皆額外附加對手最大生命值 ${descentPct}%（接下來 3 次出牌機會中此牌必不出現在手牌）！`,
        side,
        fighterId
      );
      break;
    }

    // ── Manas (瑪娜絲) Cards ──
    case 'manas_forest_guide': {
      const freshManas = { ...getFighter(state, fighterId) };
      const useIdx = freshManas.manasForestGuideUses % 5;
      const factor = (10 - useIdx) / 10;
      const nextUseCount = (useIdx + 1) % 5;
      freshManas.manasForestGuideUses = nextUseCount;
      setFighter(state, fighterId, freshManas);

      const allyTarget = getFighter(state, resolvedAllyTargetId);
      const isFullHp = allyTarget.hp >= allyTarget.maxHp;
      const missingHp = Math.max(0, allyTarget.maxHp - allyTarget.hp);
      const rawHeal = isFullHp
        ? Math.round(allyTarget.maxHp * 0.15 * factor)
        : Math.round(missingHp * 0.15 * factor);
      const pctLabel = +(15 * factor).toFixed(1);
      if (rawHeal > 0) {
        applyHealing(state, allyTarget.id, rawHeal, `森命為引(${pctLabel}%)`, effects, false, true, fighterId);
      }
      addLog(
        state.logs,
        state.round,
        'buff',
        `🌿 ${freshManas.name} 對 ${resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name} 施展【森命為引】（本次效果 ${Math.round(factor * 100)}%，${pctLabel}%${
          nextUseCount === 0 ? '，已滿 5 次循環，下次恢復 100% 原先效果' : `，循環 ${useIdx + 1}/5`
        }）。`,
        side,
        fighterId
      );
      break;
    }

    case 'manas_along_stream': {
      const freshManas = { ...getFighter(state, fighterId) };
      const useIdx = freshManas.manasStreamUses % 5;
      const factor = (10 - useIdx) / 10;
      const nextUseCount = (useIdx + 1) % 5;
      freshManas.manasStreamUses = nextUseCount;
      setFighter(state, fighterId, freshManas);

      const armorGain = Math.max(1, Math.round(12 * factor));
      const teamLiving = getTargetableTeamFighters(state, side);
      for (const member of teamLiving) {
        const curMember = getFighter(state, member.id);
        const isFullHp = curMember.hp >= curMember.maxHp;
        const missingHp = Math.max(0, curMember.maxHp - curMember.hp);
        const rawHeal = isFullHp
          ? Math.round(curMember.maxHp * 0.07 * factor)
          : Math.round(missingHp * 0.07 * factor);
        if (rawHeal > 0) {
          applyHealing(state, member.id, rawHeal, '沿溪而行', effects, false, true, fighterId);
        }
        let updatedMember = { ...getFighter(state, member.id) };
        updatedMember.manasStreamArmor += armorGain;
        updatedMember = recalculateStats(updatedMember, state.climate);
        setFighter(state, member.id, updatedMember);

        effects.push({
          id: nextUid('fx'),
          fighterId: member.id,
          side: updatedMember.side,
          text: `沿溪護甲 +${armorGain}`,
          tone: 'buff',
        });
      }

      const livingEnemies = getTargetableTeamFighters(state, oppSide);
      let wetNote = '';
      if (livingEnemies.length > 0) {
        const randEnemy = livingEnemies[Math.floor(Math.random() * livingEnemies.length)];
        addWetToFighter(state, randEnemy.id, 3, '沿溪潮濕', 2, effects, {
          emitFx: true,
          fxText: '沿溪 · 潮濕+3',
          triggerEyeForEye: true,
        });
        wetNote = `，並為隨機對手 ${randEnemy.name} 附加 3 層「潮濕」`;
      }

      const affectedNames = teamLiving.map((m) => (m.id === fighterId ? '自己' : m.name)).join('與');
      addLog(
        state.logs,
        state.round,
        'buff',
        `💧 ${freshManas.name} 施展【沿溪而行】（效果 ${Math.round(factor * 100)}%），為${affectedNames}恢復 7% 已損生命並各增加 ${armorGain} 點護甲（持續至瑪娜絲下次出牌${
          nextUseCount === 0 ? '，已滿 5 次循環，下次恢復原效' : `，循環 ${useIdx + 1}/5`
        }）${wetNote}！`,
        side,
        fighterId
      );
      break;
    }

    case 'manas_white_blossom': {
      const allyTarget = getFighter(state, resolvedAllyTargetId);
      const targetName = resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name;
      if (isRainClimate(state.climate)) {
        const isFullHp = allyTarget.hp >= allyTarget.maxHp;
        const missingHp = Math.max(0, allyTarget.maxHp - allyTarget.hp);
        const rawHeal = isFullHp
          ? Math.round(allyTarget.maxHp * 0.13)
          : Math.round(missingHp * 0.13);
        if (rawHeal > 0) {
          applyHealing(state, allyTarget.id, rawHeal, '舉步白花·雨潤', effects, false, true, fighterId);
        }
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌸 ${actor.name} 於降雨氣候對 ${targetName} 施展【舉步白花】，引動雨潤治癒！`,
          side,
          fighterId
        );
      } else {
        const updatedAlly = { ...getFighter(state, allyTarget.id) };
        // Non-stackable「生機」: replace/refresh to 2 rounds
        updatedAlly.timedModifiers = [
          ...updatedAlly.timedModifiers.filter((m) => m.type !== 'manas_vitality'),
          {
            id: nextUid('mvit'),
            label: '生機',
            type: 'manas_vitality',
            amount: 6,
            roundsRemaining: 2,
            sourceId: fighterId,
          },
        ];
        setFighter(state, allyTarget.id, updatedAlly);
        effects.push({
          id: nextUid('fx'),
          fighterId: allyTarget.id,
          side: updatedAlly.side,
          text: '生機 · 每回+6%已損命(2T)',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌼 ${actor.name} 對 ${targetName} 施展【舉步白花】，附加「生機」，接下來 2 回合每回合初回復 6% 已損生命（不可疊加）！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'manas_fallen_leaves': {
      const allyTarget = { ...getFighter(state, resolvedAllyTargetId) };
      allyTarget.timedModifiers = [
        ...allyTarget.timedModifiers,
        {
          id: nextUid('hboost'),
          label: '落葉歸根',
          type: 'heal_boost',
          amount: 25,
          roundsRemaining: 2,
        },
      ];
      setFighter(state, resolvedAllyTargetId, allyTarget);
      effects.push({
        id: nextUid('fx'),
        fighterId: resolvedAllyTargetId,
        side: allyTarget.side,
        text: '落葉歸根 · 受療+25%(2T)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🍂 ${actor.name} 對 ${resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name} 施展【落葉歸根】，接下來 2 回合受到的治療提升 25%！`,
        side,
        fighterId
      );
      break;
    }

    case 'manas_seed_of_hope': {
      const allyTarget = { ...getFighter(state, resolvedAllyTargetId) };
      allyTarget.timedModifiers = [
        ...allyTarget.timedModifiers.filter((m) => m.type !== 'debuff_immunity'),
        {
          id: nextUid('hope'),
          label: '希望之種',
          type: 'debuff_immunity',
          amount: 1,
          roundsRemaining: 2,
        },
      ];
      setFighter(state, resolvedAllyTargetId, allyTarget);
      effects.push({
        id: nextUid('fx'),
        fighterId: resolvedAllyTargetId,
        side: allyTarget.side,
        text: '希望之種 · 免疫負面(1T)',
        tone: 'parry',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🌱 ${actor.name} 對 ${resolvedAllyTargetId === fighterId ? '自身' : allyTarget.name} 播下【希望之種】，接下來 1 回合完全免疫任何負面效果！`,
        side,
        fighterId
      );
      break;
    }

    case 'manas_forest_breeze': {
      const teamLiving = getLivingTeamFighters(state, side);
      for (const member of teamLiving) {
        const updatedMember = { ...getFighter(state, member.id) };
        updatedMember.timedModifiers = [
          ...updatedMember.timedModifiers,
          {
            id: nextUid('mbreeze'),
            label: '森意徐風',
            type: 'manas_breeze',
            amount: 55,
            roundsRemaining: 2,
            sourceId: fighterId,
          },
        ];
        setFighter(state, member.id, updatedMember);
        effects.push({
          id: nextUid('fx'),
          fighterId: member.id,
          side: updatedMember.side,
          text: '森意徐風 · 出牌互療(2T)',
          tone: 'heal',
        });
      }
      soundFlags.heavy = true;
      addLog(
        state.logs,
        state.round,
        'action',
        `🍃 ${actor.name} 解放奧義【森意徐風吹盡天涯】！接下來 2 回合內，自己與隊友每次出牌都會恢復對方 5.5% 已損失生命值！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 露夏德菈 (Lushadela) ──────────
    case 'lus_silver_omen': {
      triggerLushadelaColdMoon(
        state,
        fighterId,
        { baseScale: 1, sourceLabel: '銀輝預兆', isRoundStart: false, consumeBoost: true },
        effects,
        soundFlags
      );
      break;
    }

    case 'lus_moon_offering': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.lushadelaMoonBoostCount += 1;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `祭月奉神 · 下次+80% (${freshActor.lushadelaMoonBoostCount}層)`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🕯️ ${freshActor.name} 施展【祭月奉神】，下一次「冷月長明」的判定效果增加 80%（目前累計 ${freshActor.lushadelaMoonBoostCount} 層增幅）！`,
        side,
        fighterId
      );
      break;
    }

    case 'lus_gaze_fate': {
      const freshActor = { ...getFighter(state, fighterId) };
      const omens: CardInstance[] = [];
      const kept: CardInstance[] = [];
      for (const c of freshActor.hand) {
        if (c.defId === 'lus_silver_omen') omens.push(c);
        else kept.push(c);
      }
      freshActor.hand = kept;
      if (omens.length > 0) {
        freshActor.deck.push(...omens);
        const offeringSpec = CHARACTERS.lushadela.deckSpec.find((c) => c.id === 'lus_moon_offering');
        if (offeringSpec) {
          for (let i = 0; i < omens.length; i++) {
            const deckIdx = freshActor.deck.findIndex((c) => c.defId === 'lus_moon_offering');
            if (deckIdx !== -1) {
              const [existing] = freshActor.deck.splice(deckIdx, 1);
              freshActor.hand.push(existing);
            } else {
              freshActor.hand.push({
                uid: nextUid(offeringSpec.id),
                defId: offeringSpec.id,
                name: offeringSpec.name,
                category: offeringSpec.category,
                summary: offeringSpec.summary,
                briefDescription: offeringSpec.briefDescription,
                description: offeringSpec.description,
                traitLabel: offeringSpec.traitLabel,
              });
            }
          }
        }
        setFighter(state, fighterId, recalculateStats(freshActor, state.climate));
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `棄 ${omens.length} 銀輝 → 得 ${omens.length} 祭月`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🔭 ${freshActor.name} 施展【望天示命】，丟棄手牌中 ${omens.length} 張【銀輝預兆】，獲得等量 ${omens.length} 張【祭月奉神】！`,
          side,
          fighterId
        );
      } else {
        const omenSpec = CHARACTERS.lushadela.deckSpec.find((c) => c.id === 'lus_silver_omen');
        if (omenSpec) {
          for (let i = 0; i < 2; i++) {
            const deckIdx = freshActor.deck.findIndex((c) => c.defId === 'lus_silver_omen');
            if (deckIdx !== -1) {
              const [existing] = freshActor.deck.splice(deckIdx, 1);
              freshActor.hand.push(existing);
            } else {
              freshActor.hand.push({
                uid: nextUid(omenSpec.id),
                defId: omenSpec.id,
                name: omenSpec.name,
                category: omenSpec.category,
                summary: omenSpec.summary,
                briefDescription: omenSpec.briefDescription,
                description: omenSpec.description,
                traitLabel: omenSpec.traitLabel,
              });
            }
          }
        }
        setFighter(state, fighterId, recalculateStats(freshActor, state.climate));
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '望天示命 · 銀輝預兆+2',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🔭 ${freshActor.name} 施展【望天示命】（手牌無銀輝預兆），將 2 張【銀輝預兆】加入手牌！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'lus_gentle_light': {
      const freshActor = { ...getFighter(state, fighterId) };
      const offerings: CardInstance[] = [];
      const kept: CardInstance[] = [];
      for (const c of freshActor.hand) {
        if (c.defId === 'lus_moon_offering') offerings.push(c);
        else kept.push(c);
      }
      freshActor.hand = kept;
      if (offerings.length > 0) {
        freshActor.deck.push(...offerings);
        const omenSpec = CHARACTERS.lushadela.deckSpec.find((c) => c.id === 'lus_silver_omen');
        if (omenSpec) {
          for (let i = 0; i < offerings.length; i++) {
            const deckIdx = freshActor.deck.findIndex((c) => c.defId === 'lus_silver_omen');
            if (deckIdx !== -1) {
              const [existing] = freshActor.deck.splice(deckIdx, 1);
              freshActor.hand.push(existing);
            } else {
              freshActor.hand.push({
                uid: nextUid(omenSpec.id),
                defId: omenSpec.id,
                name: omenSpec.name,
                category: omenSpec.category,
                summary: omenSpec.summary,
                briefDescription: omenSpec.briefDescription,
                description: omenSpec.description,
                traitLabel: omenSpec.traitLabel,
              });
            }
          }
        }
        setFighter(state, fighterId, recalculateStats(freshActor, state.climate));
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `棄 ${offerings.length} 祭月 → 得 ${offerings.length} 銀輝`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `✨ ${freshActor.name} 施展【垂憐柔光】，丟棄手牌中 ${offerings.length} 張【祭月奉神】，獲得等量 ${offerings.length} 張【銀輝預兆】！`,
          side,
          fighterId
        );
      } else {
        const offeringSpec = CHARACTERS.lushadela.deckSpec.find((c) => c.id === 'lus_moon_offering');
        if (offeringSpec) {
          for (let i = 0; i < 2; i++) {
            const deckIdx = freshActor.deck.findIndex((c) => c.defId === 'lus_moon_offering');
            if (deckIdx !== -1) {
              const [existing] = freshActor.deck.splice(deckIdx, 1);
              freshActor.hand.push(existing);
            } else {
              freshActor.hand.push({
                uid: nextUid(offeringSpec.id),
                defId: offeringSpec.id,
                name: offeringSpec.name,
                category: offeringSpec.category,
                summary: offeringSpec.summary,
                briefDescription: offeringSpec.briefDescription,
                description: offeringSpec.description,
                traitLabel: offeringSpec.traitLabel,
              });
            }
          }
        }
        setFighter(state, fighterId, recalculateStats(freshActor, state.climate));
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '垂憐柔光 · 祭月奉神+2',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `✨ ${freshActor.name} 施展【垂憐柔光】（手牌無祭月奉神），將 2 張【祭月奉神】加入手牌！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'lus_moon_emerges': {
      const prevCli = state.climate;
      if (isNightClimate(prevCli)) {
        const nextClimate: SceneClimateState = {
          ...prevCli,
          moon: 'full_moon',
          fullMoonLockedUntilNightEnds: true,
          transitionSeq: prevCli.transitionSeq + 1,
          lastTransitionSummary: '',
        };
        nextClimate.lastTransitionSummary = getClimateHeadline(nextClimate);
        state.climate = nextClimate;
        getAllFighterIds(state.format).forEach((fid) => {
          const f = getFighter(state, fid);
          if (isFighterAlive(f)) {
            setFighter(state, fid, recalculateStats(f, state.climate));
          }
        });
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '夜雲出月 · 轉為滿月 · 再動+1！',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `🌕 ${actor.name} 施展【夜雲出月】，撥開夜幕強制將氣候轉為【滿月】（持續至本次黑夜類型氣候結束），並可立即再出一張牌！`,
          side,
          fighterId
        );
      } else if (state.climateProfile?.disallowNight) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '聖光領域 · 再動+1',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `☀️ ${actor.name} 施展【夜雲出月】，但此戰場禁絕「黑夜」類型氣候，天象未被動搖（仍可再出一張牌）！`,
          side,
          fighterId
        );
      } else {
        const nextClimate: SceneClimateState = {
          ...prevCli,
          dayPhase: 'night',
          moon: 'none',
          fullMoonLockedUntilNightEnds: false,
          phaseRoundsRemaining: prevCli.isChaos ? 1 : 2,
          transitionSeq: prevCli.transitionSeq + 1,
          lastTransitionSummary: '',
        };
        nextClimate.lastTransitionSummary = getClimateHeadline(nextClimate);
        state.climate = nextClimate;
        const daiIdsToInsert: FighterId[] = [];
        getAllFighterIds(state.format).forEach((fid) => {
          let f = { ...getFighter(state, fid) };
          if (!isFighterAlive(f)) return;
          if (f.charId === 'yuyuchen') {
            f.timeRotationStacks += 2;
            effects.push({
              id: nextUid('fx'),
              fighterId: fid,
              side: f.side,
              text: '晝夜交替 · 輪轉時空+2',
              tone: 'buff',
            });
            addLog(
              state.logs,
              state.round,
              'buff',
              `${f.name} 感應晝夜交替，獲得 2 層「輪轉時空」（目前 ${f.timeRotationStacks} 層）！`,
              f.side,
              fid
            );
          }
          if (f.charId === 'daioshuke' && canFighterTriggerPassive(f)) {
            daiIdsToInsert.push(fid);
          }
          f = recalculateStats(f, state.climate);
          setFighter(state, fid, f);
        });
        for (const did of daiIdsToInsert) {
          const dCur = getFighter(state, did);
          if (!canFighterTriggerPassive(dCur)) continue;
          effects.push({
            id: nextUid('fx'),
            fighterId: did,
            side: dCur.side,
            text: '晝夜切換 · 電容填入「！」',
            tone: 'buff',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `⚡ ${dCur.name} 感應晝夜切換，電容空位自動填入 1 層「！」！`,
            dCur.side,
            did
          );
          insertDaioshukeCapacitorSymbol(state, did, '!', effects, soundFlags);
        }
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '夜雲出月 · 晝轉黑夜 · 再動+1！',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `🌑 ${actor.name} 施展【夜雲出月】，將白晝類型氣候強制轉變為一般【黑夜】氣候（${getClimateHeadline(state.climate)}），並可立即再出一張牌！`,
          side,
          fighterId
        );
      }
      extraActionGranted += 1;
      break;
    }

    case 'lus_moon_prayer': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.lushadelaPrayerActive = true;
      setFighter(state, fighterId, freshActor);
      soundFlags.heavy = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '月神祈求 · 出牌連判(80%)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🌙 ${freshActor.name} 解放奧義【月神，吾向您祈求】！本回合內每有角色出牌，皆將觸發一次「冷月長明」判定（基礎效果降低 20% 為 80%）！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 艾蘭．希耶妲 (Ailan) ──────────
    case 'ailan_death_price': {
      let freshActor = { ...getFighter(state, fighterId) };
      const selfLoss = Math.max(1, Math.round(freshActor.maxHp / 2));
      freshActor.ailanDeathErosionStacks += 2;
      const erosionStacks = freshActor.ailanDeathErosionStacks;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `死亡侵蝕 +2 (${erosionStacks})`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${freshActor.name} 獻祭 50% 最大生命施展【死亡代償】，獲得 2 層「死亡侵蝕」（目前 ${erosionStacks} 層）！`,
        side,
        fighterId
      );
      applyDirectHpLoss(state, fighterId, selfLoss, '死亡代償', effects, soundFlags);

      if (!checkWinner(state) && erosionStacks > 0) {
        const livingAllies = getTargetableTeamFighters(state, side).filter((a) => a.id !== fighterId);
        const boostPct = Math.round(erosionStacks * 2.5 * 1000) / 1000;
        for (const ally of livingAllies) {
          const curAlly = getFighter(state, ally.id);
          if (!isFighterTargetable(curAlly)) continue;
          const missingHp = Math.max(0, curAlly.maxHp - curAlly.hp);
          const healAmt = state.difficulty === 'simple' ? 0 : Math.round(missingHp * erosionStacks * 0.03);
          if (healAmt > 0) {
            applyHealing(state, ally.id, healAmt, '死亡代償', effects, false, false, fighterId);
          }
          const boostedAlly = {
            ...getFighter(state, ally.id),
            ailanDeathPriceAtkBoostPct:
              Math.round(((getFighter(state, ally.id).ailanDeathPriceAtkBoostPct ?? 0) + boostPct) * 1000) /
              1000,
          };
          setFighter(state, ally.id, boostedAlly);
          effects.push({
            id: nextUid('fx'),
            fighterId: ally.id,
            side: boostedAlly.side,
            text: `死亡代償 · 下擊+${boostPct}%傷`,
            tone: 'buff',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `⚔️ 依 ${freshActor.name} 的 ${erosionStacks} 層「死亡侵蝕」，隊友 ${boostedAlly.name}${
              healAmt > 0 ? ` 恢復了 ${healAmt} 點生命，` : ''
            }下次攻擊傷害提升 ${boostPct}%！`,
            side,
            ally.id
          );
        }
      }
      break;
    }

    case 'ailan_styx_crossing': {
      const actorBefore = getFighter(state, fighterId);
      const targetBefore = getFighter(state, resolvedTargetId);
      if (targetBefore && !targetBefore.isSummon && isFighterTargetable(targetBefore)) {
        applyDeathErosionToFighter(state, resolvedTargetId as FighterId, 1, '冥河異渡', effects, soundFlags);
      }
      if (!checkWinner(state)) {
        const curSelf = getFighter(state, fighterId);
        if (isFighterTargetable(curSelf) && curSelf.hp > 0) {
          applyDirectHpLoss(state, fighterId, curSelf.hp, '冥河異渡', effects, soundFlags);
        }
      }
      if (isFighterTargetable(actorBefore)) {
        soundFlags.slash = true;
      }
      break;
    }

    case 'ailan_reincarnation': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.ailanNextReviveReincarnation = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '輪迴再戰 · 下次復活侵蝕×2',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${freshActor.name} 施展【輪迴再戰】，下次復活時將改為獲得 2 層「死亡侵蝕」！`,
        side,
        fighterId
      );
      break;
    }

    case 'ailan_iron_coffin': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.ailanNextReviveCoffin = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '鐵棺入墳 · 2T復活全體侵蝕',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚔️ ${freshActor.name} 施展【鐵棺入墳】，下次復活改為需要 2 回合，復活時將為對手全體附加 1 層「死亡侵蝕」！`,
        side,
        fighterId
      );
      break;
    }

    case 'ailan_revival_seal': {
      let freshActor = { ...getFighter(state, fighterId) };
      const consumed = freshActor.ailanDeathErosionStacks;
      const reviveGain = Math.floor(consumed / 2);
      freshActor.ailanDeathErosionStacks = 0;
      freshActor.ailanRevivesRemaining += reviveGain;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: reviveGain > 0 ? `復甦之印 · 重生+${reviveGain}` : '復甦之印 · 淨化侵蝕',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        consumed > 0
          ? `⚔️ ${freshActor.name} 施展【復甦之印】，消耗全部 ${consumed} 層「死亡侵蝕」，獲得 ${reviveGain} 次重生次數（目前剩餘 ${freshActor.ailanRevivesRemaining} 次）！`
          : `⚔️ ${freshActor.name} 打出【復甦之印】，但目前無「死亡侵蝕」層數可消耗。`,
        side,
        fighterId
      );
      break;
    }

    case 'ailan_daylily_realm': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.ailanDaylilyPrimed = true;
      setFighter(state, fighterId, freshActor);
      soundFlags.heavy = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '日光蘭之境 · 禁錮就緒',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `🌺 ${freshActor.name} 解放奧義【日光蘭之境】！下次死亡進入深淵沉眠時，將為對方全體附加 1 層「死亡侵蝕」並可選擇「禁錮」一名對手！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 瑟蕾莎 (Celesa) & 召喚物 (Summons) ──────────
    case 'celesa_tactics_rally': {
      let freshActor = { ...getFighter(state, fighterId) };
      const prevStacks = freshActor.celesaTacticsStacks ?? 0;
      const nextStacks = Math.min(10, prevStacks + 3);
      const gained = nextStacks - prevStacks;
      freshActor.celesaTacticsStacks = nextStacks;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: gained > 0 ? `戰術 +${gained} (${nextStacks}/10)` : '戰術已滿 (10/10)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🎖️ ${freshActor.name} 號令【戰術集結】，獲得 ${gained} 層「戰術」（目前 ${nextStacks}/10 層，攻擊加成 +${nextStacks * 4}%）！`,
        side,
        fighterId
      );
      break;
    }

    case 'celesa_legion_strike': {
      let freshActor = { ...getFighter(state, fighterId) };
      const tactics = freshActor.celesaTacticsStacks ?? 0;
      let summonKind: SummonKind | null = null;
      let cost = 0;
      if (tactics >= 7) {
        summonKind = 'ultimate_weapon';
        cost = 7;
      } else if (tactics >= 5) {
        summonKind = 'tank';
        cost = 5;
      } else if (tactics >= 2) {
        summonKind = 'turret';
        cost = 2;
      }

      if (!summonKind) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '戰術不足 (<2層)',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `🎖️ ${freshActor.name} 打出【軍團出擊】，但「戰術」不足 2 層，未能完成召喚。`,
          side,
          fighterId
        );
        break;
      }

      const deployRes = deployCelesaSummonWithCap(state, fighterId, summonKind, '軍團出擊', effects);
      if (deployRes.status === 'blocked') {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '召喚物皆為高階 · 無法替換',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `⚙️ ${freshActor.name} 發動【軍團出擊】，但場上已達 3 台召喚物上限且全為更高階單位，未能替換或整補！`,
          side,
          fighterId
        );
        break;
      }

      freshActor = { ...getFighter(state, fighterId) };
      freshActor.celesaTacticsStacks = tactics - cost;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      if (deployRes.status === 'spawned') {
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚙️ ${freshActor.name} 消耗 ${cost} 層「戰術」發動【軍團出擊】，在身前召喚【${deployRes.unit.name}】（生命 ${deployRes.unit.maxHp} · 攻擊 ${deployRes.unit.atk} · 速度 ${deployRes.unit.speed}，將於下回合啟動）！`,
          side,
          fighterId
        );
      } else if (deployRes.status === 'replaced') {
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚙️ ${freshActor.name} 消耗 ${cost} 層「戰術」發動【軍團出擊】（已達 3 隻召喚物上限），以高階【${deployRes.unit.name}】（生命 ${deployRes.unit.maxHp} · 攻擊 ${deployRes.unit.atk} · 速度 ${deployRes.unit.speed}）替換了低階【${deployRes.replaced.name}】！`,
          side,
          fighterId
        );
      } else if (deployRes.status === 'healed') {
        addLog(
          state.logs,
          state.round,
          'buff',
          `🔧 ${freshActor.name} 消耗 ${cost} 層「戰術」發動【軍團出擊】（已達 3 隻召喚物上限），為同等級【${deployRes.unit.name}】回復滿生命（${deployRes.unit.hp}/${deployRes.unit.maxHp}）！`,
          side,
          fighterId
        );
      }

      if (isDayClimate(state.climate) && Math.random() < 0.2) {
        const bonusRes = deployCelesaSummonWithCap(
          state,
          fighterId,
          summonKind,
          '白晝軍團增援',
          effects
        );
        if (bonusRes.status === 'spawned') {
          addLog(
            state.logs,
            state.round,
            'buff',
            `☀️ 白晝氣候激勵！${freshActor.name} 額外召喚一台【${bonusRes.unit.name}】（將於下回合啟動）！`,
            side,
            fighterId
          );
        } else if (bonusRes.status === 'replaced') {
          addLog(
            state.logs,
            state.round,
            'buff',
            `☀️ 白晝氣候激勵！額外召喚的【${bonusRes.unit.name}】替換了低階【${bonusRes.replaced.name}】！`,
            side,
            fighterId
          );
        } else if (bonusRes.status === 'healed') {
          addLog(
            state.logs,
            state.round,
            'buff',
            `☀️ 白晝氣候激勵！為同階【${bonusRes.unit.name}】額外回復滿生命！`,
            side,
            fighterId
          );
        }
      }
      break;
    }

    case 'celesa_emergency_repair': {
      let freshActor = { ...getFighter(state, fighterId) };
      const tactics = freshActor.celesaTacticsStacks ?? 0;
      if (tactics < 2) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '戰術不足 (<2層)',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `🔧 ${freshActor.name} 打出【緊急修補】，但「戰術」不足 2 層，未能修復召喚物。`,
          side,
          fighterId
        );
        break;
      }

      freshActor.celesaTacticsStacks = tactics - 2;
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      const livingSummons = getOwnerLivingSummons(state, fighterId);
      if (livingSummons.length === 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '緊急修補 · 無召喚物',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🔧 ${freshActor.name} 消耗 2 層「戰術」施展【緊急修補】，但場上目前沒有存活的召喚物。`,
          side,
          fighterId
        );
        break;
      }

      for (const summon of livingSummons) {
        const healAmt = Math.max(1, Math.round(summon.maxHp * 0.4));
        applyHealing(state, summon.id, healAmt, '緊急修補', effects, true);
      }
      break;
    }

    case 'celesa_cover_retreat': {
      const freshActor = { ...getFighter(state, fighterId) };
      const livingSummons = getOwnerLivingSummons(state, fighterId);
      const count = livingSummons.length;
      if (count === 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '掩護撤退 · 無召喚物',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `🛡️ ${freshActor.name} 打出【掩護撤退】，但場上無召喚物可供爆破掩護。`,
          side,
          fighterId
        );
        break;
      }

      for (const summon of livingSummons) {
        effects.push({
          id: nextUid('fx'),
          fighterId: summon.id,
          side: summon.side,
          text: '掩護爆破！',
          tone: 'damage',
        });
        removeSummonFromState(state, summon.id);
      }
      const gainedCharges = count * 3;
      const updatedActor = {
        ...getFighter(state, fighterId),
        celesaRetreatDrCharges: (getFighter(state, fighterId).celesaRetreatDrCharges ?? 0) + gainedCharges,
      };
      setFighter(state, fighterId, updatedActor);
      syncSelectedTargets(state);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `掩護撤退 · ${gainedCharges}次-75%傷`,
        tone: 'parry',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `💥 ${updatedActor.name} 發動【掩護撤退】引爆 ${count} 台召喚物，獲得 ${gainedCharges} 次「75% 傷害減免」（累計 ${updatedActor.celesaRetreatDrCharges} 次）！`,
        side,
        fighterId
      );
      break;
    }

    case 'celesa_beacon_fire': {
      const freshActor = getFighter(state, fighterId);
      soundFlags.heavy = true;
      const deployedNames: string[] = [];
      for (const kind of ['ultimate_weapon', 'tank', 'turret'] as const) {
        const res = deployCelesaSummonWithCap(state, fighterId, kind, '烽火連天', effects);
        if (res.status === 'spawned') {
          deployedNames.push(`召喚【${res.unit.name}】`);
        } else if (res.status === 'replaced') {
          deployedNames.push(`以【${res.unit.name}】替換【${res.replaced.name}】`);
        } else if (res.status === 'healed') {
          deployedNames.push(`【${res.unit.name}】回復滿生命`);
        }
      }
      if (isDayClimate(state.climate) && Math.random() < 0.2) {
        const dayBonusPool: SummonKind[] = ['turret', 'tank', 'ultimate_weapon'];
        const bonusKind = dayBonusPool[Math.floor(Math.random() * dayBonusPool.length)];
        const bonusRes = deployCelesaSummonWithCap(
          state,
          fighterId,
          bonusKind,
          '白晝軍團增援',
          effects
        );
        if (bonusRes.status === 'spawned') {
          deployedNames.push(`白晝額外召喚【${bonusRes.unit.name}】`);
        } else if (bonusRes.status === 'replaced') {
          deployedNames.push(`白晝額外以【${bonusRes.unit.name}】替換【${bonusRes.replaced.name}】`);
        } else if (bonusRes.status === 'healed') {
          deployedNames.push(`白晝額外為【${bonusRes.unit.name}】回復滿生命`);
        }
      }
      addLog(
        state.logs,
        state.round,
        'action',
        `🔥 ${freshActor.name} 解放奧義【烽火連天】！${
          deployedNames.length > 0 ? deployedNames.join('、') : '場上皆為滿血高階召喚物'
        }（場上上限 3 台，新召喚物將於下回合啟動）！`,
        side,
        fighterId
      );
      break;
    }

    case 'summon_mg_strafe': {
      const freshActor = getFighter(state, fighterId);
      const perHit = Math.max(1, Math.round(freshActor.atk));
      for (let i = 0; i < 6; i++) {
        if (checkWinner(state)) break;
        const vanguardTargetId = resolveSummonLineTargetId(state, oppSide, 'vanguard', resolvedTargetId);
        if (!vanguardTargetId) break;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: vanguardTargetId,
          rawDamage: perHit,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: `機槍掃射 (${i + 1}/6)`,
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'summon_mortar_fire': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.max(1, Math.round(freshActor.atk));
      const backlineTargetId = resolveSummonLineTargetId(state, oppSide, 'backline', resolvedTargetId);
      if (backlineTargetId) {
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: backlineTargetId,
          rawDamage: dmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          skipVanguardShare: true,
          label: '迫擊砲火',
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'summon_suppress_fire': {
      const freshActor = getFighter(state, fighterId);
      const perHit = Math.max(1, Math.round(freshActor.atk / 10));
      for (let i = 0; i < 6; i++) {
        if (checkWinner(state)) break;
        const vanguardTargetId = resolveSummonLineTargetId(state, oppSide, 'vanguard', resolvedTargetId);
        if (!vanguardTargetId) break;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: vanguardTargetId,
          rawDamage: perHit,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: `壓制射擊 (${i + 1}/6)`,
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'summon_t75_mg': {
      const freshActor = getFighter(state, fighterId);
      const perHit = Math.max(1, Math.round(freshActor.atk / 12));
      for (let i = 0; i < 8; i++) {
        if (checkWinner(state)) break;
        const vanguardTargetId = resolveSummonLineTargetId(state, oppSide, 'vanguard', resolvedTargetId);
        if (!vanguardTargetId) break;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: vanguardTargetId,
          rawDamage: perHit,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: `T75班用機槍射擊 (${i + 1}/8)`,
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'summon_high_artillery': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.max(1, Math.round(freshActor.atk));
      const backlineTargetId = resolveSummonLineTargetId(state, oppSide, 'backline', resolvedTargetId);
      if (backlineTargetId) {
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: backlineTargetId,
          rawDamage: dmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          skipVanguardShare: true,
          label: '高位砲火',
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'summon_self_destruct': {
      const freshActor = getFighter(state, fighterId);
      const blastDmg = Math.max(1, Math.round(freshActor.maxHp / 2));
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      soundFlags.heavy = true;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '自我毀滅 · 全體爆破！',
        tone: 'damage',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        `💥 ${freshActor.name} 啟動【自我毀滅】，對對手全體造成自身 50% 最大生命（${blastDmg} 點）傷害後引爆消失！`,
        side,
        fighterId
      );
      for (const enemy of livingEnemies) {
        if (checkWinner(state) || !isFighterTargetable(getFighter(state, enemy.id))) continue;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: enemy.id,
          rawDamage: blastDmg,
          ignoreArmor: false,
          canTriggerReflect: false,
          isDirectAttack: true,
          isAoe: true,
          label: '自我毀滅',
          effects,
          soundFlags,
        });
      }
      removeSummonFromState(state, fighterId);
      syncSelectedTargets(state);
      break;
    }

    // ────────── 伊涅 (Ine - 西洋劍術大師) ──────────
    case 'ine_opening': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.max(1, Math.round(freshActor.atk / 5));
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '起手式',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        const healAmt = Math.max(1, Math.round(freshActor.maxHp / 10));
        applyHealing(state, fighterId, healAmt, '起手式', effects);
        const postActor = { ...getFighter(state, fighterId), ineOpeningStacks: 1 };
        setFighter(state, fighterId, postActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '起手 · 下次突刺×2',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚔️ ${postActor.name} 進入「起手」劍架（無法被對手解除，將在下次出牌後消失）。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'ine_thrust': {
      const freshActor = getFighter(state, fighterId);
      const hasOpening = ineOpeningBefore > 0;
      const dmg = Math.max(1, Math.round(freshActor.atk * (hasOpening ? 2 : 1)));
      if (hasOpening) soundFlags.heavy = true;
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: hasOpening ? '突刺 (起手×2)' : '突刺',
        effects,
        soundFlags,
      });
      if (hasOpening && !checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        const curActor = getFighter(state, fighterId);
        const postActor = {
          ...curActor,
          ineIntoArrayStacks: 1,
          timedModifiers: [
            ...curActor.timedModifiers,
            {
              id: nextUid('ine_spd'),
              label: '突刺加速',
              type: 'speed_buff' as const,
              amount: 3,
              roundsRemaining: 1,
            },
          ],
        };
        setFighter(state, fighterId, postActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '入陣 · 本回速+3 · 下次上挑×4',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚔️ ${postActor.name} 藉「起手」順勢突刺造成雙倍傷害、本回合速度提升 3 點，並獲得「入陣」（無法被對手解除，將在下次出牌後消失）！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'ine_uppercut': {
      const freshActor = getFighter(state, fighterId);
      const hasIntoArray = ineIntoArrayBefore > 0;
      const dmg = Math.max(1, Math.round(freshActor.atk * (hasIntoArray ? 4 : 1)));
      if (hasIntoArray) soundFlags.heavy = true;
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: hasIntoArray ? '上挑 (入陣×4)' : '上挑',
        effects,
        soundFlags,
      });
      if (hasIntoArray && !checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        const postActor = { ...getFighter(state, fighterId), ineMeteorRounds: 2 };
        setFighter(state, fighterId, postActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '流星 (2T) · 碎星×8',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌠 ${postActor.name} 藉「入陣」上挑造成四倍傷害，凝聚「流星」劍意（持續 2 回合）！`,
          side,
          fighterId
        );

        const targetAfterUppercut = getFighter(state, resolvedTargetId);
        if (isFighterTargetable(targetAfterUppercut) && Math.random() < 0.25) {
          if (!blockIfDebuffImmune(state, resolvedTargetId, '上挑失手', effects)) {
            setFighter(state, resolvedTargetId, {
              ...targetAfterUppercut,
              nextPlayFumble: true,
            });
            effects.push({
              id: nextUid('fx'),
              fighterId: resolvedTargetId,
              side: targetAfterUppercut.side,
              text: '下次出牌失手！',
              tone: 'debuff',
            });
            addLog(
              state.logs,
              state.round,
              'action',
              `💫 ${postActor.name}【上挑】凌厲劍氣震懾 ${targetAfterUppercut.name}（25% 機率命中），使其下一次出牌時將會失手！`,
              side,
              fighterId
            );
            triggerKarmaEyeForEye(state, resolvedTargetId, { kind: 'fumble' }, effects);
          }
        }
      }
      break;
    }

    case 'ine_starbreaker': {
      const freshActor = getFighter(state, fighterId);
      const hasMeteor = ineMeteorBefore > 0;
      const dmg = Math.max(1, Math.round(freshActor.atk * (hasMeteor ? 8 : 1)));
      if (hasMeteor) soundFlags.heavy = true;
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: hasMeteor ? '碎星 (流星×8)' : '碎星',
        effects,
        soundFlags,
      });
      if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
        const clearedActor = recalculateStats(
          {
            ...getFighter(state, fighterId),
            timedModifiers: [],
            pendingSpeedBuffs: [],
            bleedStacks: 0,
            poisonStacks: 0,
            stunSkipActions: 0,
            discardSpeedBoostActive: false,
            halfDamageShieldStacks: 0,
            iaiParryStacks: 0,
            weigoStacks: 0,
            dodgeStacks: 0,
            bladeRecords: [],
            tenkoRecords: [],
            pendingFollowUps: [],
            marchStacks: 0,
            eagleEyeStacks: 0,
            rapidFireStacks: 0,
            liWaterShieldCharges: 0,
            celesaRetreatDrCharges: 0,
            manasStreamArmor: 0,
            karmaAttackCurseActive: false,
            karmaBloodDebtBonus: 0,
            karmaEyeForEyeCharges: 0,
            karmaCurseVulnStacks: 0,
            karmaBoneArmor: 0,
            karmaBoneAtkStacks: 0,
            karmaBoneAtkPct: 0,
            ailanDeathErosionStacks: 0,
            ailanDeathPriceAtkBoostPct: 0,
            shulkDoubleSpeedActive: false,
            shulkFreeSwapActive: false,
            shulkJumpDodgeCharges: 0,
            shulkJumpDeputyCharges: 0,
            shulkShieldCharges: 0,
            shulkSlashBoostActive: false,
            shulkStunCharges: 0,
            ineOpeningStacks: 0,
            ineIntoArrayStacks: 0,
            ineMeteorRounds: 0,
            nextPlayFumble: false,
            luoNextDmgHalvedStacks: 0,
            luoDmgHalvedTimers: [],
            capacitorSlots: [],
            daioshukeExtraPlayNext: false,
            daioshukeBonusActionActiveThisTurn: false,
            daioshukeSignalFloodRounds: 0,
            daioshukeFloodBonusUsedThisTurn: false,
            daioshukeFreeSwapPending: false,
            daioshukeFreeSwapActive: false,
            vaChaosAtkBuffs: [],
          },
          state.climate
        );
        setFighter(state, fighterId, clearedActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '碎星極境 · 移除所有效果',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `✨ ${clearedActor.name} 解放奧義【碎星】${hasMeteor ? '（流星 8 倍爆發！）' : ''}，使用後移除了自身所有效果。`,
          side,
          fighterId
        );
      }
      break;
    }

    // ────────── 洛洛薇 (Luoluowei - 心盲妄想) ──────────
    case 'luo_delusion': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.luoDelusionCharges = (freshActor.luoDelusionCharges ?? 0) + 4;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `妄想成真 · 4次必中`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔮 ${freshActor.name} 發動奧義【妄想成真】！接下來 4 次出牌機會，選定的背面牌都將強制判定猜對（目前累計 ${freshActor.luoDelusionCharges} 次）！`,
        side,
        fighterId
      );
      break;
    }

    case 'luo_grope': {
      const mult = luoHadDouble ? 2 : 1;
      const freshActor = getFighter(state, fighterId);
      const healAmt = Math.max(1, Math.round(freshActor.maxHp * 0.12 * mult));
      const dmgAmt = Math.max(1, Math.round(freshActor.maxHp * 0.1 * mult));
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `${luoUsedDelusion ? '妄想成真' : '猜對'}【晦暗摸索】${mult > 1 ? ' ×2' : ''}`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `👁️ ${freshActor.name} ${luoUsedDelusion ? '藉由「妄想成真」化為' : '猜中'}【晦暗摸索】${mult > 1 ? '（心如明鏡 雙倍效果！）' : ''}！`,
        side,
        fighterId
      );
      applyHealing(state, fighterId, healAmt, '晦暗摸索', effects);

      const vanguardTargetId = resolveSummonLineTargetId(state, oppSide, 'vanguard', resolvedTargetId);
      if (vanguardTargetId) {
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: vanguardTargetId,
          rawDamage: dmgAmt,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: '晦暗摸索',
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'luo_point': {
      const mult = luoHadDouble ? 2 : 1;
      const freshActor = { ...getFighter(state, fighterId) };
      const barrierAmt = Math.max(1, Math.round(freshActor.maxHp * 0.12 * mult));
      freshActor.timedModifiers = [
        ...freshActor.timedModifiers,
        {
          id: nextUid('luo_bar'),
          label: '盲人指物',
          type: 'barrier',
          amount: barrierAmt,
          roundsRemaining: 2,
        },
      ];
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `${luoUsedDelusion ? '妄想成真' : '猜對'}【盲人指物】+${barrierAmt}屏障`,
        tone: 'buff',
      });

      const enemyMains = getTargetableTeamFighters(state, oppSide);
      const enemyDeputy =
        (state.format === '2v2' ? enemyMains.find((f) => f.slot === 1) : undefined) ??
        enemyMains[0] ??
        getTeamLivingSummons(state, oppSide)[0];

      if (enemyDeputy) {
        const curDeputy = { ...getFighter(state, enemyDeputy.id) };
        const existingTimers =
          curDeputy.luoDmgHalvedTimers && curDeputy.luoDmgHalvedTimers.length > 0
            ? curDeputy.luoDmgHalvedTimers
            : Array.from({ length: curDeputy.luoNextDmgHalvedStacks ?? 0 }, () => 2);
        const nextTimers = [...existingTimers, ...Array.from({ length: mult }, () => 2)];
        curDeputy.luoDmgHalvedTimers = nextTimers;
        curDeputy.luoNextDmgHalvedStacks = nextTimers.length;
        setFighter(state, enemyDeputy.id, curDeputy);
        effects.push({
          id: nextUid('fx'),
          fighterId: enemyDeputy.id,
          side: enemyDeputy.side,
          text: `盲人指物 · 傷害減半${mult > 1 ? ' ×2' : ''} (2T)`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🦯 ${freshActor.name} ${luoUsedDelusion ? '藉由「妄想成真」化為' : '猜中'}【盲人指物】${mult > 1 ? '（心如明鏡 雙倍效果！）' : ''}，獲得 ${barrierAmt} 點屏障（2 回合），並使 ${curDeputy.name} 接下來 ${mult} 次造成的傷害降低 50%（兩回合後消失）！`,
          side,
          fighterId
        );
      } else {
        addLog(
          state.logs,
          state.round,
          'buff',
          `🦯 ${freshActor.name} ${luoUsedDelusion ? '藉由「妄想成真」化為' : '猜中'}【盲人指物】${mult > 1 ? '（心如明鏡 雙倍效果！）' : ''}，獲得 ${barrierAmt} 點屏障（2 回合）！`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'luo_clear_mirror': {
      const freshActor = { ...getFighter(state, fighterId) };
      freshActor.luoFreeSwapPending = true;
      freshActor.luoDoubleGuessNext = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `${luoUsedDelusion ? '妄想成真' : '猜對'}【心如明鏡】下回免換 & 雙倍`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔮 ${freshActor.name} ${luoUsedDelusion ? '藉由「妄想成真」化為' : '猜中'}【心如明鏡】！下回合可不消耗出牌機會自由交換前鋒與副將，且下次猜測正確時獲得雙倍效果（不可疊加，猜錯即消散）！`,
        side,
        fighterId
      );
      break;
    }

    case 'luo_miss': {
      const curLuo = { ...getFighter(state, fighterId) };
      const isSimple = state.difficulty === 'simple';
      if (!isSimple) {
        curLuo.luoEliminateWrongNext = true;
        curLuo.luoEliminatedGuessByCardUid = buildLuoEliminatedGuessMap(curLuo);
      } else {
        curLuo.luoEliminateWrongNext = false;
        curLuo.luoEliminatedGuessByCardUid = {};
      }
      setFighter(state, fighterId, curLuo);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: isSimple ? '猜測錯誤 · 無效丟棄' : '猜測錯誤 · 下次排錯',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'action',
        isSimple
          ? `🙈 ${curLuo.name} 猜測錯誤！選定牌實際為【${playedCard.name}】，無任何效果並直接丟棄。`
          : `🙈 ${curLuo.name} 猜測錯誤！選定牌實際為【${playedCard.name}】，無任何效果並直接丟棄（下一次猜測將自動刪去一個錯誤選項${
              luoHadDouble ? '；「心如明鏡」雙倍效果隨之消散' : ''
            }）。`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 妮托娜 (Nitona - 曜日幽魂) ──────────
    case 'nit_triangle_tomb': {
      let freshActor = { ...getFighter(state, fighterId) };
      const tombRounds = freshActor.nitonaNextTombDoubleDuration ? 2 : 1;
      freshActor.nitonaNextTombDoubleDuration = false;
      setFighter(state, fighterId, freshActor);

      const targetNow = { ...getFighter(state, resolvedTargetId) };
      if (isFighterTargetable(targetNow)) {
        if (targetNow.nitonaTombAppliedThisRound) {
          effects.push({
            id: nextUid('fx'),
            fighterId: resolvedTargetId,
            side: targetNow.side,
            text: '三角陵墓 · 不可疊加',
            tone: 'buff',
          });
          addLog(
            state.logs,
            state.round,
            'buff',
            `🏺 ${targetNow.name} 本回合已受過【三角陵墓】封印，無法疊加！`,
            side,
            fighterId
          );
        } else {
          const sealGoal = targetNow.hand.length <= 2 ? 1 : 2;
          const unsealedIndices = targetNow.hand
            .map((c, idx) => (!isCardPyramidSealed(c) ? idx : -1))
            .filter((idx) => idx !== -1);
          for (let i = unsealedIndices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [unsealedIndices[i], unsealedIndices[j]] = [unsealedIndices[j], unsealedIndices[i]];
          }
          const picked = unsealedIndices.slice(0, Math.min(sealGoal, unsealedIndices.length));
          const handCopy = [...targetNow.hand];
          const sealedNames: string[] = [];
          for (const idx of picked) {
            handCopy[idx] = {
              ...handCopy[idx],
              pyramidSealedRounds: Math.max(handCopy[idx].pyramidSealedRounds ?? 0, tombRounds),
            };
            sealedNames.push(handCopy[idx].name);
          }
          targetNow.hand = handCopy;
          targetNow.nitonaTombAppliedThisRound = true;
          setFighter(state, resolvedTargetId, targetNow);

          if (picked.length > 0) {
            effects.push({
              id: nextUid('fx'),
              fighterId: resolvedTargetId,
              side: targetNow.side,
              text: `金字塔封印 ${picked.length} 張 (${tombRounds}T)`,
              tone: 'debuff',
            });
            addLog(
              state.logs,
              state.round,
              'action',
              `🏺 ${freshActor.name} 召喚【三角陵墓】，將 ${targetNow.name} 的 ${picked.length} 張手牌（${sealedNames.join('、')}）封入金字塔（持續 ${tombRounds} 回合，無法打出亦無法丟棄）！`,
              side,
              fighterId
            );
          } else {
            effects.push({
              id: nextUid('fx'),
              fighterId: resolvedTargetId,
              side: targetNow.side,
              text: '無可封印手牌',
              tone: 'buff',
            });
            addLog(
              state.logs,
              state.round,
              'buff',
              `🏺 ${freshActor.name} 施展【三角陵墓】，但 ${targetNow.name} 手中無可封印的手牌。`,
              side,
              fighterId
            );
          }
        }
      }

      if (isFighterTargetable(getFighter(state, fighterId))) {
        applyDirectHpLoss(state, fighterId, 15, '三角陵墓代價', effects, soundFlags);
      }
      break;
    }

    case 'nit_sacred_coffin': {
      const freshActor = { ...getFighter(state, fighterId) };
      const keptHand: CardInstance[] = [];
      const removedTombs: CardInstance[] = [];
      for (const c of freshActor.hand) {
        if (c.defId === 'nit_triangle_tomb') {
          const { pyramidSealedRounds: _cleared, ...cleanCard } = c;
          removedTombs.push(cleanCard);
        } else {
          keptHand.push(c);
        }
      }
      if (removedTombs.length === 0) {
        applyHealing(state, fighterId, 15, '聖棺審判', effects);
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚱️ ${freshActor.name} 發動【聖棺審判】，因手牌中無【三角陵墓】，改為恢復自身 15% 日光能量！`,
          side,
          fighterId
        );
        break;
      }

      freshActor.hand = keptHand;
      freshActor.deck = [...freshActor.deck, ...removedTombs];
      freshActor.nitonaNextTombDoubleDuration = true;
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `聖棺審判 · 移墓${removedTombs.length} · 下次翻倍`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚱️ ${freshActor.name} 發動【聖棺審判】，將手牌中 ${removedTombs.length} 張【三角陵墓】移回牌庫，下次【三角陵墓】封印作用時間翻倍（不扣減日光能量）！`,
        side,
        fighterId
      );
      break;
    }

    case 'nit_ghost_burial': {
      const teammates = getTargetableTeamFighters(state, side).filter(
        (f) => f.id !== fighterId && !f.isSummon
      );
      if (teammates.length === 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '幽魂陪葬 · 無隊友可封',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🕯️ ${getFighter(state, fighterId).name} 施展【幽魂陪葬】，場上無存活隊友，未封印任何手牌。`,
          side,
          fighterId
        );
        break;
      }

      const teammate = { ...getFighter(state, teammates[0].id) };
      const unsealedIndices = teammate.hand
        .map((c, idx) => (!isCardPyramidSealed(c) ? idx : -1))
        .filter((idx) => idx !== -1);
      const fallbackCount = pickAiNitonaBurialCount(state, fighterId);
      const requested =
        typeof burialSealCount === 'number' && Number.isFinite(burialSealCount)
          ? Math.floor(burialSealCount)
          : fallbackCount;
      const sealCount = Math.max(0, Math.min(unsealedIndices.length, requested));

      if (sealCount > 0) {
        for (let i = unsealedIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [unsealedIndices[i], unsealedIndices[j]] = [unsealedIndices[j], unsealedIndices[i]];
        }
        const picked = unsealedIndices.slice(0, sealCount);
        const handCopy = [...teammate.hand];
        for (const idx of picked) {
          handCopy[idx] = {
            ...handCopy[idx],
            pyramidSealedRounds: Math.max(handCopy[idx].pyramidSealedRounds ?? 0, 1),
          };
        }
        teammate.hand = handCopy;
        setFighter(state, teammate.id, teammate);

        effects.push({
          id: nextUid('fx'),
          fighterId: teammate.id,
          side: teammate.side,
          text: `陪葬封印 ${sealCount} 張`,
          tone: 'debuff',
        });
        applyHealing(state, fighterId, sealCount * 10, '幽魂陪葬', effects);
        const mateMissingHp = Math.max(0, teammate.maxHp - teammate.hp);
        const mateHealRaw = Math.round(mateMissingHp * 0.1 * sealCount);
        const mateActualHeal =
          mateHealRaw > 0
            ? applyHealing(
                state,
                teammate.id,
                mateHealRaw,
                `幽魂陪葬（封印${sealCount}張）`,
                effects,
                false,
                false,
                fighterId
              )
            : 0;
        addLog(
          state.logs,
          state.round,
          'buff',
          mateActualHeal > 0
            ? `🕯️ ${getFighter(state, fighterId).name} 施展【幽魂陪葬】，隨機將隊友 ${teammate.name} 的 ${sealCount} 張手牌封入金字塔，恢復自身 ${sealCount * 10}% 日光能量，並恢復 ${teammate.name} ${mateActualHeal} 點生命！`
            : `🕯️ ${getFighter(state, fighterId).name} 施展【幽魂陪葬】，隨機將隊友 ${teammate.name} 的 ${sealCount} 張手牌封入金字塔，恢復 ${sealCount * 10}% 日光能量！`,
          side,
          fighterId
        );
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '幽魂陪葬 · 封印 0 張',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🕯️ ${getFighter(state, fighterId).name} 施展【幽魂陪葬】，選擇不封印隊友手牌。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'nit_sun_blessing': {
      const freshActor = { ...getFighter(state, fighterId) };
      if (isRainClimate(state.climate)) {
        const rainName = getRainLabel(state.climate) ?? '降雨';
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `${rainName} · 太陽庇佑不生效`,
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌧️ 受【${rainName}】氣候遮蔽日光影響，${freshActor.name} 打出的【太陽庇佑】不生效！`,
          side,
          fighterId
        );
        break;
      }
      freshActor.nitonaSunBlessingActive = true;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '太陽庇佑 · 出牌回2%',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `☀️ ${freshActor.name} 綻放【太陽庇佑】：本回合內每當任何角色打出一張牌，自身恢復 2% 日光能量！`,
        side,
        fighterId
      );
      break;
    }

    case 'nit_entomb': {
      state.nitonaPendingEntombTriggers = (state.nitonaPendingEntombTriggers ?? 0) + 1;
      applyHealing(state, fighterId, 10, '神封', effects);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '神封 · 下回合封8張',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚰️ ${getFighter(state, fighterId).name} 發動【神封】恢復 10% 日光能量，並預約下回合隨機將全場最多 8 張手牌封入金字塔！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── 戴奧修克 (Daioshuke - 機械授軀) ──────────
    case 'dai_charge': {
      let freshActor = { ...getFighter(state, fighterId) };
      freshActor.timedModifiers.push({
        id: nextUid('arm'),
        label: '充能護甲',
        type: 'armor',
        amount: 10,
        roundsRemaining: 2,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '護甲 +10',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🔋 ${freshActor.name} 執行【充能】獲得 10 點護甲（持續 1 回合），並同時填入符號「＃」。`,
        side,
        fighterId
      );
      insertDaioshukeCapacitorSymbol(state, fighterId, '#', effects, soundFlags);
      break;
    }

    case 'dai_gear_slash': {
      const freshActor = getFighter(state, fighterId);
      const dmg = Math.max(1, Math.round(freshActor.atk));
      soundFlags.slash = true;
      applyDamageInstance({
        state,
        attackerId: fighterId,
        targetId: resolvedTargetId,
        rawDamage: dmg,
        ignoreArmor: false,
        canTriggerReflect: true,
        isDirectAttack: true,
        label: '齒輪劍擊',
        effects,
        soundFlags,
      });
      if (isFighterAlive(getFighter(state, fighterId))) {
        insertDaioshukeCapacitorSymbol(state, fighterId, '*', effects, soundFlags);
      }
      break;
    }

    case 'dai_drive_core': {
      const freshActor = getFighter(state, fighterId);
      const healAmt = Math.max(1, Math.round((freshActor.maxHp * 12) / 100));
      applyHealing(state, fighterId, healAmt, '驅動核心', effects);
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚙️ ${freshActor.name} 啟動【驅動核心】，恢復自身 12% 最大生命（${healAmt} 點）並同時填入符號「＆」！`,
        side,
        fighterId
      );
      insertDaioshukeCapacitorSymbol(state, fighterId, '&', effects, soundFlags);
      break;
    }

    case 'dai_omni_part': {
      insertDaioshukeCapacitorSymbol(state, fighterId, '!', effects, soundFlags);
      break;
    }

    case 'dai_signal_flood': {
      let freshActor = { ...getFighter(state, fighterId) };
      freshActor.daioshukeSignalFloodRounds = 1;
      if (state.format === '2v2') {
        freshActor.daioshukeFreeSwapPending = true;
      }
      const grantBonusNow = !freshActor.daioshukeBonusActionActiveThisTurn && !freshActor.daioshukeFloodBonusUsedThisTurn;
      if (grantBonusNow) {
        freshActor.daioshukeFloodBonusUsedThisTurn = true;
        extraActionGranted += 1;
      }
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '洪流 · 全符號效果啟動(1T)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⚡ ${freshActor.name} 釋放奧義【洪流】：1 回合內同時套用全部電容符號效果（速度+4、反彈 50% 傷、多出 1 張、每出牌回 1% 命、+30 護甲、攻擊翻倍、下回可無限換位）！`,
        side,
        fighterId
      );
      break;
    }

    // ────────── Vivian & Anastasia (秩序＆渾沌) ──────────
    case 'va_conservation_arrow': {
      let freshActor = { ...getFighter(state, fighterId) };
      const orderAvail = freshActor.vaOrderEnergy ?? 0;
      const consumedOrder = Math.min(3, orderAvail);
      if (consumedOrder > 0) {
        freshActor.vaOrderEnergy = orderAvail - consumedOrder;
        setFighter(state, fighterId, freshActor);
      }
      const perHitDmg = Math.max(1, Math.round(freshActor.atk * 0.45));
      const hits = 1 + consumedOrder;
      soundFlags.heavy = hits >= 2;
      soundFlags.slash = hits === 1;
      addLog(
        state.logs,
        state.round,
        'action',
        consumedOrder > 0
          ? `🏹 ${freshActor.name} 施展【守恆之箭】：自動消耗 ${consumedOrder} 層秩序能量，連續射出 ${hits} 次 45% 攻擊力（${perHitDmg} 點）秩序光箭！`
          : `🏹 ${freshActor.name} 施展【守恆之箭】：射出 45% 攻擊力（${perHitDmg} 點）秩序光箭！`,
        side,
        fighterId
      );
      for (let hit = 0; hit < hits; hit++) {
        if (checkWinner(state) || !isFighterTargetable(getFighter(state, resolvedTargetId))) break;
        applyDamageInstance({
          state,
          attackerId: fighterId,
          targetId: resolvedTargetId,
          rawDamage: perHitDmg,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: hits > 1 ? `守恆之箭 (${hit + 1}/${hits})` : '守恆之箭',
          effects,
          soundFlags,
        });
      }
      break;
    }

    case 'va_heaven_earth': {
      let freshActor = { ...getFighter(state, fighterId) };
      freshActor.timedModifiers.push({
        id: nextUid('arm'),
        label: '天圓地方護甲',
        type: 'armor',
        amount: 15,
        roundsRemaining: 3,
      });
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);

      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '天圓地方 · 護甲+15 (2T)',
        tone: 'buff',
      });

      const enemies = getTargetableTeamFighters(state, oppSide);
      for (const enemy of enemies) {
        if (blockIfDebuffImmune(state, enemy.id, '天圓地方減速', effects)) continue;
        let curEnemy = { ...getFighter(state, enemy.id) };
        curEnemy.timedModifiers.push({
          id: nextUid('slow'),
          label: '天圓地方減速',
          type: 'speed_debuff',
          amount: 2,
          roundsRemaining: 3,
        });
        curEnemy = recalculateStats(curEnemy, state.climate);
        setFighter(state, enemy.id, curEnemy);
        effects.push({
          id: nextUid('fx'),
          fighterId: enemy.id,
          side: curEnemy.side,
          text: '天圓地方 速度-2 (2T)',
          tone: 'speedDown',
        });
        triggerKarmaEyeForEye(
          state,
          enemy.id,
          { kind: 'speed_debuff', amount: 2, label: '天圓地方', roundsRemaining: 3 },
          effects
        );
      }
      addLog(
        state.logs,
        state.round,
        'buff',
        `🛡️ ${freshActor.name} 施展【天圓地方】：獲得 15 點護甲並使對手全體速度降低 2 點（皆持續 2 回合）！`,
        side,
        fighterId
      );
      break;
    }

    case 'va_origin_law': {
      let freshActor = { ...getFighter(state, fighterId) };
      const orderAvail = freshActor.vaOrderEnergy ?? 0;
      const consumedOrder = Math.min(3, orderAvail);
      if (consumedOrder > 0) {
        freshActor.vaOrderEnergy = orderAvail - consumedOrder;
        setFighter(state, fighterId, freshActor);
      }
      const perHeal = Math.max(1, Math.round(freshActor.atk * 0.55));
      const healTimes = 1 + consumedOrder;
      const totalRawHeal = perHeal * healTimes;
      const targetSister: 'vivian' | 'anastasia' =
        freshActor.twinMode === 'anastasia' ? 'anastasia' : 'vivian';
      const actualHeal = applyTwinSisterHealing(
        state,
        fighterId,
        targetSister,
        totalRawHeal,
        consumedOrder > 0 ? `本源律法 (耗${consumedOrder}秩序)` : '本源律法',
        effects
      );
      if (actualHeal === 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: consumedOrder > 0 ? `本源律法 · 生命已滿 (耗${consumedOrder})` : '本源律法 · 生命已滿',
          tone: 'heal',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚖️ ${freshActor.name} 展開【本源律法】${consumedOrder > 0 ? `（自動消耗 ${consumedOrder} 層秩序能量，共 ${healTimes} 次 55% 攻擊力回復）` : ''}，但目前生命已滿。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'va_otherworld_blessing': {
      let freshActor = { ...getFighter(state, fighterId) };
      if ((freshActor.vivianHp ?? 0) <= 0 || (freshActor.anastasiaHp ?? 0) <= 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '雙生一方陣亡 · 庇佑失效',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚠️ ${freshActor.name} 施放【異世庇佑】，但雙生之中已有成員陣亡，無法共同承擔傷害。`,
          side,
          fighterId
        );
        break;
      }
      freshActor.vaAnastasiaGuardCharges = (freshActor.vaAnastasiaGuardCharges ?? 0) + 3;
      freshActor.vaAnastasiaGuardRounds = 2;
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `異世庇佑 ×${freshActor.vaAnastasiaGuardCharges} (2T)`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🛡️ ${freshActor.name} 展開【異世庇佑】：接下來 3 次受到的傷害改由 Vivian 與 Anastasia 共同承擔（累計 ${freshActor.vaAnastasiaGuardCharges} 次，2 回合後消失）！`,
        side,
        fighterId
      );
      break;
    }

    case 'va_chaos_transform': {
      triggeredStanceSwitch = true;
      extraActionGranted += 1;
      switchTwinSister(state, fighterId, 'anastasia', effects);
      break;
    }

    case 'va_turbulent_scout': {
      let freshActor = { ...getFighter(state, fighterId) };
      const chaosAvail = freshActor.vaChaosEnergy ?? 0;
      const consumedChaos = Math.min(3, chaosAvail);
      if (consumedChaos > 0) {
        freshActor.vaChaosEnergy = chaosAvail - consumedChaos;
        setFighter(state, fighterId, freshActor);
      }
      const anaMult = getAnastasiaClimateMultiplier(state.climate);
      const perHitDmg = Math.max(1, Math.round(freshActor.atk * 0.75 * anaMult));
      const hits = 1 + consumedChaos;
      soundFlags.heavy = hits >= 2;
      soundFlags.slash = hits === 1;
      addLog(
        state.logs,
        state.round,
        'action',
        consumedChaos > 0
          ? `🌑 ${freshActor.name} 施展【亂流斥候】：自動消耗 ${consumedChaos} 層渾沌能量，於反世界連續斬出 ${hits} 次 75% 攻擊力（${perHitDmg} 點）渾沌傷害！`
          : `🌑 ${freshActor.name} 施展【亂流斥候】：於反世界斬出 75% 攻擊力（${perHitDmg} 點）渾沌傷害！`,
        side,
        fighterId
      );
      for (let hit = 0; hit < hits; hit++) {
        const negTarget = getNegativeFighter(state, resolvedTargetId);
        if (!negTarget || !isNegativeCombatantSelectable(negTarget)) break;
        applyDamageOnNegativeTarget(
          state,
          fighterId,
          resolvedTargetId,
          perHitDmg,
          hits > 1 ? `亂流斥候 (${hit + 1}/${hits})` : '亂流斥候',
          effects,
          soundFlags
        );
      }
      break;
    }

    case 'va_chaos_truth': {
      let freshActor = { ...getFighter(state, fighterId) };
      const vivHp = freshActor.vivianHp ?? 0;
      const anaHp = freshActor.anastasiaHp ?? 0;
      if (vivHp <= 0 || anaHp <= 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '雙生一方陣亡 · 混沌真理失效',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚠️ ${freshActor.name} 施展【混沌真理】，但 Vivian 與 Anastasia 之中已有成員陣亡，【混沌真理】無法作用！`,
          side,
          fighterId
        );
        break;
      }
      const anaMult = getAnastasiaClimateMultiplier(state.climate);
      if (anaHp > vivHp) {
        freshActor.vivianHp = anaHp;
        freshActor.anastasiaHp = vivHp;
        freshActor.hp = anaHp + vivHp;
        setFighter(state, fighterId, freshActor);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `混沌置換 (V:${anaHp}/A:${vivHp})`,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚖️ ${freshActor.name} 施展【混沌真理】：Anastasia 生命（${anaHp}）高於 Vivian（${vivHp}），雙生生命互換為 Vivian ${anaHp} / Anastasia ${vivHp}！`,
          side,
          fighterId
        );
      } else if (vivHp > anaHp && anaHp > 0) {
        const healAmt = Math.max(1, Math.round(((vivHp - anaHp) / 2) * anaMult));
        applyTwinSisterHealing(state, fighterId, 'anastasia', healAmt, '混沌真理', effects);
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '混沌真理 · 生命相同',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `⚖️ ${freshActor.name} 施展【混沌真理】，Vivian 與 Anastasia 生命相同（${vivHp}），未發生變化。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'va_otherworld_support': {
      const anaMult = getAnastasiaClimateMultiplier(state.climate);
      let negTarget = getNegativeFighter(state, resolvedAllyTargetId);
      if (!negTarget || negTarget.benched || negTarget.isSummon || negTarget.hp <= 0) {
        const fallbackId = getTeamFighterIds(side, state.format).find((id) => {
          const cand = getNegativeFighter(state, id);
          return Boolean(cand && !cand.benched && !cand.isSummon && cand.hp > 0);
        });
        negTarget = fallbackId ? getNegativeFighter(state, fallbackId) : undefined;
      }
      if (!negTarget || negTarget.benched || negTarget.isSummon || negTarget.hp <= 0) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '反世界無可恢復目標',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `🌑 ${actor.name} 施展【異世援護】，但反世界中沒有可恢復的存活己方目標。`,
          side,
          fighterId
        );
        break;
      }
      const missingNeg = Math.max(0, negTarget.maxHp - negTarget.hp);
      const healAmt = missingNeg > 0 ? Math.max(1, Math.round(((missingNeg * 3) / 8) * anaMult)) : 0;
      const nextNegHp = Math.min(negTarget.maxHp, negTarget.hp + healAmt);
      const actualHeal = Math.max(0, nextNegHp - negTarget.hp);
      if (actualHeal > 0) {
        setNegativeFighter(state, negTarget.id, { ...negTarget, hp: nextNegHp });
      }
      const isSelfNeg = negTarget.id === fighterId;
      effects.push({
        id: nextUid('fx'),
        fighterId: negTarget.id,
        side: negTarget.side,
        text: actualHeal > 0 ? `反世界回復 +${actualHeal}` : '反世界生命已滿',
        tone: 'heal',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        actualHeal > 0
          ? `🌑 ${actor.name} 施展【異世援護】${anaMult > 1 ? '（黑夜增幅 1.2×）' : ''}，為反世界的${isSelfNeg ? '自身' : `隊友「${negTarget.name}」`}恢復 ${actualHeal} 點生命（反世界 ${nextNegHp}/${negTarget.maxHp}）！`
          : `🌑 ${actor.name} 施展【異世援護】，但反世界${isSelfNeg ? '自身' : `隊友「${negTarget.name}」`}目前生命已滿。`,
        side,
        fighterId
      );
      break;
    }

    case 'va_heaven_chaos_ruin': {
      let freshActor = { ...getFighter(state, fighterId) };
      const chaosAvail = freshActor.vaChaosEnergy ?? 0;
      const consumedChaos = Math.min(3, chaosAvail);
      if (consumedChaos > 0) {
        freshActor.vaChaosEnergy = chaosAvail - consumedChaos;
      }
      const anaMult = getAnastasiaClimateMultiplier(state.climate);
      const rawAtkGain = 5 + consumedChaos * 5;
      const atkGain = Math.max(1, Math.round(rawAtkGain * anaMult));
      freshActor.vaChaosAtkBuffs = [
        ...(freshActor.vaChaosAtkBuffs ?? []),
        { amount: atkGain, remainingPlays: 2 },
      ];
      freshActor = recalculateStats(freshActor, state.climate);
      setFighter(state, fighterId, freshActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `天紊地滅 · 攻+${atkGain} (後2次出牌)`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🌑 ${freshActor.name} 施展【天紊地滅】${consumedChaos > 0 ? `（消耗 ${consumedChaos} 層渾沌能量）` : ''}${anaMult > 1 ? '（黑夜增幅 1.2×）' : ''}：Anastasia 自身後續 2 次出牌攻擊力提升 ${atkGain} 點（現攻 ${freshActor.atk}；切換為 Vivian 不保留）！`,
        side,
        fighterId
      );
      break;
    }

    case 'va_order_return': {
      triggeredStanceSwitch = true;
      extraActionGranted += 1;
      switchTwinSister(state, fighterId, 'vivian', effects);
      break;
    }

    case 'author_smile': {
      if (Math.random() < 0.5) {
        adjustAuthorMood(state, fighterId, 4, '作者微笑', effects);
      } else {
        const curAuth = getFighter(state, fighterId);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '作者微笑 · 未提升',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `🙂 ${actor.name} 打出【作者微笑】（50% 機率未觸發），好心情維持 ${curAuth.authorMood ?? 0}%。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'author_laugh': {
      if (Math.random() < 0.25) {
        soundFlags.heavy = true;
        adjustAuthorMood(state, fighterId, 8, '作者大笑', effects);
      } else {
        const curAuth = getFighter(state, fighterId);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '作者大笑 · 未提升',
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'action',
          `😄 ${actor.name} 打出【作者大笑】（75% 機率未觸發），好心情維持 ${curAuth.authorMood ?? 0}%。`,
          side,
          fighterId
        );
      }
      break;
    }

    case 'author_rocking_horse': {
      soundFlags.heavy = true;
      adjustAuthorMood(state, fighterId, 14, '作者玩搖搖馬', effects);
      break;
    }
  }

  // Celesa mid-turn Tactics >= 8 bonus action unlock (once per turn)
  if (!checkWinner(state) && !cardFizzled && isFighterAlive(getFighter(state, fighterId))) {
    const postCelesa = getFighter(state, fighterId);
    if (
      postCelesa &&
      postCelesa.charId === 'celesa' &&
      !postCelesa.isSummon &&
      postCelesa.celesaTacticsStacks >= 8 &&
      !postCelesa.celesaBonusActionUsedThisTurn
    ) {
      setFighter(state, fighterId, {
        ...postCelesa,
        celesaBonusActionUsedThisTurn: true,
      });
      extraActionGranted += 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '兵權 ≥8 戰術 · 再出+1張',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🎖️ ${postCelesa.name} 的「戰術」已達 ${postCelesa.celesaTacticsStacks} 層（≥8），觸發被動「兵權」本次出牌多出 1 張！`,
        side,
        fighterId
      );
    }
  }

  // Kagetsuki passive「殘影掠隙」: on every card played, deal (self.speed - enemy.speed) * 15 * 0.7 damage to slower enemies
  if (!checkWinner(state) && canFighterTriggerPassive(getFighter(state, fighterId))) {
    const freshKag = getFighter(state, fighterId);
    if (freshKag.charId === 'kagetsuki') {
      const livingEnemies = getTargetableEnemyCombatants(state, oppSide);
      for (const enemy of livingEnemies) {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, fighterId))) break;
        const freshEnemy = getFighter(state, enemy.id);
        if (!isFighterAlive(freshEnemy)) continue;
        // Immobile statues with negative sentinel speed (e.g. Karma -999) are exempt from speed-gap damage explosion
        if (freshEnemy.charId === 'karma' || freshEnemy.speed <= 0) continue;
        const speedDiff = freshKag.speed - freshEnemy.speed;
        if (speedDiff > 0) {
          const isSimple = state.difficulty === 'simple';
          const gapDmg = isSimple ? 35 : Math.round(speedDiff * 15 * 0.7);
          if (gapDmg > 0) {
            effects.push({
              id: nextUid('fx'),
              fighterId,
              side,
              text: '殘影掠隙！',
              tone: 'buff',
            });
            addLog(
              state.logs,
              state.round,
              'action',
              isSimple
                ? `🌙 ${freshKag.name} 觸發被動「殘影掠隙」（速度 ${freshKag.speed} > ${freshEnemy.speed}），對 ${freshEnemy.name} 固定造成 ${gapDmg} 點傷害！`
                : `🌙 ${freshKag.name} 觸發被動「殘影掠隙」，以速度差（${freshKag.speed} vs ${freshEnemy.speed}）對 ${freshEnemy.name} 造成 ${gapDmg} 點傷害！`,
              side,
              fighterId
            );
            applyDamageInstance({
              state,
              attackerId: fighterId,
              targetId: freshEnemy.id,
              rawDamage: gapDmg,
              ignoreArmor: false,
              canTriggerReflect: false,
              isDirectAttack: false,
              label: '殘影掠隙',
              effects,
              soundFlags,
            });
          }
        }
      }
    }
  }
    }
  } finally {
    const completedCtx = activeCardVisionCtx;
    activeCardVisionCtx = null;

    if (completedCtx && completedCtx.state === state && isFighterAlive(getFighter(state, fighterId))) {
      if (completedCtx.triggeredAttack) {
        triggerShulkVisionReward(state, fighterId, 'attack', '攻擊傷害', effects);
      }
      if (completedCtx.triggeredHeal) {
        triggerShulkVisionReward(state, fighterId, 'heal', '生命回復', effects);
      }
      if (hasActiveVisionFor(state, fighterId, 'speed')) {
        let postSpeedActor = { ...getFighter(state, fighterId) };
        const speedChanged =
          postSpeedActor.speed !== speedSnapshotBefore.speed ||
          postSpeedActor.baseSpeed !== speedSnapshotBefore.baseSpeed ||
          postSpeedActor.pendingSpeedBuffs.length !== speedSnapshotBefore.pendingSpeedBuffs.length ||
          postSpeedActor.shulkPendingDoubleSpeed !== speedSnapshotBefore.shulkPendingDoubleSpeed ||
          postSpeedActor.marchStacks > speedSnapshotBefore.marchStacks;

        if (speedChanged) {
          postSpeedActor.baseSpeed = speedSnapshotBefore.baseSpeed;
          postSpeedActor.pendingSpeedBuffs = [...speedSnapshotBefore.pendingSpeedBuffs];
          postSpeedActor.shulkPendingDoubleSpeed = speedSnapshotBefore.shulkPendingDoubleSpeed;
          postSpeedActor.marchStacks = speedSnapshotBefore.marchStacks;
          const nonSpeedMods = postSpeedActor.timedModifiers.filter(
            (m) => m.type !== 'speed_buff' && m.type !== 'speed_debuff'
          );
          postSpeedActor.timedModifiers = [...nonSpeedMods, ...speedSnapshotBefore.speedMods];
          postSpeedActor = recalculateStats(postSpeedActor, state.climate);
          // Handle timeRotationStacks direct card speed shift (e.g. Yuyuchen)
          const residualSpeedDiff = postSpeedActor.speed - speedSnapshotBefore.speed;
          if (residualSpeedDiff !== 0) {
            postSpeedActor.timedModifiers.push({
              id: nextUid('vis_spd'),
              label: '本源窺探封速',
              type: residualSpeedDiff > 0 ? 'speed_debuff' : 'speed_buff',
              amount: Math.abs(residualSpeedDiff),
              roundsRemaining: 1,
            });
            postSpeedActor = recalculateStats(postSpeedActor, state.climate);
          }
          setFighter(state, fighterId, postSpeedActor);
          soundFlags.parry = true;
          triggerShulkVisionReward(state, fighterId, 'speed', '速度改變', effects);
        }
      }
    }
  }

  // Update universal post-play speed/ATK modifiers (after Future Vision speed check so system transitions don't trigger it):
  // Clear universal discard +2 speed boost, Karma bone ATK stacks, and Ailan 死亡代償 ATK boost after next card play
  if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
    let postPlayActor = { ...getFighter(state, fighterId) };
    const hadDiscardBoost = postPlayActor.discardSpeedBoostActive;
    const hadKarmaBoneAtk =
      postPlayActor.karmaBoneAtkStacks > 0 || postPlayActor.karmaBoneAtkPct > 0;
    const hadAilanAtkBoost = cardKarmaTracker.consumedAilanDeathPriceAtkBoost;
    let speedFlagChanged = false;

    if (hadKarmaBoneAtk) {
      postPlayActor.karmaBoneAtkStacks = 0;
      postPlayActor.karmaBoneAtkPct = 0;
      speedFlagChanged = true;
    }
    if (hadDiscardBoost) {
      postPlayActor.discardSpeedBoostActive = false;
      speedFlagChanged = true;
    }
    if (hadAilanAtkBoost) {
      postPlayActor.ailanDeathPriceAtkBoostPct = 0;
      speedFlagChanged = true;
    }
    if (postPlayActor.ineFreeDiscardUsedThisAction || postPlayActor.luoFreeDiscardUsedThisAction) {
      postPlayActor.ineFreeDiscardUsedThisAction = false;
      postPlayActor.luoFreeDiscardUsedThisAction = false;
      speedFlagChanged = true;
    }
    if (ineOpeningBefore > 0 && (cardFizzled || playedCard.defId !== 'ine_opening')) {
      postPlayActor.ineOpeningStacks = 0;
      speedFlagChanged = true;
    }
    if (ineIntoArrayBefore > 0 && (cardFizzled || playedCard.defId !== 'ine_thrust' || ineOpeningBefore === 0)) {
      postPlayActor.ineIntoArrayStacks = 0;
      speedFlagChanged = true;
    }
    if (
      vaChaosBuffsCountBefore > 0 &&
      postPlayActor.charId === 'vivian_anastasia' &&
      !postPlayActor.isSummon &&
      postPlayActor.twinMode === 'anastasia' &&
      (postPlayActor.vaChaosAtkBuffs?.length ?? 0) > 0
    ) {
      postPlayActor.vaChaosAtkBuffs = (postPlayActor.vaChaosAtkBuffs ?? [])
        .map((buff, idx) =>
          idx < vaChaosBuffsCountBefore
            ? { ...buff, remainingPlays: buff.remainingPlays - 1 }
            : buff
        )
        .filter((buff) => buff.remainingPlays > 0);
      speedFlagChanged = true;
    }

    if (speedFlagChanged) {
      postPlayActor = recalculateStats(postPlayActor, state.climate);
      setFighter(state, fighterId, postPlayActor);
    }
  }

  // Manas「森意徐風吹盡天涯」: for 2 rounds, whenever self or teammate plays a card, heal the other for 55/1000 missing HP
  if (
    !checkWinner(state) &&
    playedCard.defId !== 'manas_forest_breeze' &&
    isFighterAlive(getFighter(state, fighterId))
  ) {
    const curActor = getFighter(state, fighterId);
    const breezeMods = curActor.timedModifiers.filter((m) => m.type === 'manas_breeze');
    const breezeStacks = breezeMods.length;
    if (breezeStacks > 0) {
      const breezeSourceId = breezeMods[0]?.sourceId ?? fighterId;
      const livingTeammate = getLivingTeamFighters(state, side).find((f) => f.id !== fighterId);
      const healTarget = livingTeammate ?? (state.format === '1v1' ? curActor : null);
      if (healTarget) {
        const isFullHp = healTarget.hp >= healTarget.maxHp;
        const missingHp = Math.max(0, healTarget.maxHp - healTarget.hp);
        const rawHeal = isFullHp
          ? Math.round(((healTarget.maxHp * 55) / 1000) * breezeStacks)
          : Math.round(((missingHp * 55) / 1000) * breezeStacks);
        if (rawHeal > 0) {
          applyHealing(state, healTarget.id, rawHeal, '森意徐風', effects, false, true, breezeSourceId);
        }
      }
    }
  }

  // Yuyuchen passive「無窮大使」: gain 1 undispellable stack of「輪轉時空」after playing any card
  if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
    let freshYuy = { ...getFighter(state, fighterId) };
    if (freshYuy.charId === 'yuyuchen') {
      freshYuy.timeRotationStacks += 1;
      freshYuy = recalculateStats(freshYuy, state.climate);
      setFighter(state, fighterId, freshYuy);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: `輪轉時空 (${freshYuy.timeRotationStacks})`,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `⏳ ${freshYuy.name} 觸發被動「無窮大使」，獲得 1 層「輪轉時空」（目前 ${freshYuy.timeRotationStacks} 層：減傷 ${Math.min(40, freshYuy.timeRotationStacks * 2)}%、速度 +${Math.min(8, freshYuy.timeRotationStacks)}、傷害 +${Math.min(30, +(freshYuy.timeRotationStacks * 2.5).toFixed(1))}%）。`,
        side,
        fighterId
      );
    }
  }

  // Vivian & Anastasia passive: Vivian gains +2 渾沌能量 (max 10) per card played; Anastasia gains +2 秩序能量 (max 10) per card played
  if (!checkWinner(state) && twinFormBeforeCard && canFighterTriggerPassive(getFighter(state, fighterId))) {
    const freshTwin = { ...getFighter(state, fighterId) };
    if (twinFormBeforeCard === 'vivian') {
      const prevChaos = freshTwin.vaChaosEnergy ?? 0;
      const nextChaos = Math.min(10, prevChaos + 2);
      const gained = nextChaos - prevChaos;
      freshTwin.vaChaosEnergy = nextChaos;
      setFighter(state, fighterId, freshTwin);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: gained > 0 ? `渾沌能量 +${gained} (${nextChaos}/10)` : '渾沌能量已滿 (10/10)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        gained > 0
          ? `🌑 ${freshTwin.name}（Vivian）出牌凝聚了 ${gained} 層「渾沌能量」（目前 ${nextChaos}/10 層）。`
          : `🌑 ${freshTwin.name}（Vivian）出牌觸發「秩序＆渾沌」，「渾沌能量」已達上限 10/10 層。`,
        side,
        fighterId
      );
    } else {
      const prevOrder = freshTwin.vaOrderEnergy ?? 0;
      const nextOrder = Math.min(10, prevOrder + 2);
      const gained = nextOrder - prevOrder;
      freshTwin.vaOrderEnergy = nextOrder;
      setFighter(state, fighterId, freshTwin);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: gained > 0 ? `秩序能量 +${gained} (${nextOrder}/10)` : '秩序能量已滿 (10/10)',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        gained > 0
          ? `🕊️ ${freshTwin.name}（Anastasia）出牌凝聚了 ${gained} 層「秩序能量」（目前 ${nextOrder}/10 層）。`
          : `🕊️ ${freshTwin.name}（Anastasia）出牌觸發「秩序＆渾沌」，「秩序能量」已達上限 10/10 層。`,
        side,
        fighterId
      );
    }
  }

  // Resolve on-card-played reactive effects triggered against the actor who just played a card
  if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
    // A. 逐烈閃 delayed follow-up strike
    const postActor = { ...getFighter(state, fighterId) };
    if (postActor.pendingFollowUps.length > 0) {
      const followUps = [...postActor.pendingFollowUps];
      postActor.pendingFollowUps = [];
      setFighter(state, fighterId, postActor);

      for (const fu of followUps) {
        if (checkWinner(state) || !isFighterAlive(getFighter(state, fighterId))) break;
        const fuAttacker = getFighter(state, fu.attackerId);
        addLog(
          state.logs,
          state.round,
          'action',
          `${postActor.name} 出牌後觸發【${fu.label}】，再承受 ${fu.damage} 點等量傷害！`,
          fuAttacker.side,
          fu.attackerId
        );
        applyDamageInstance({
          state,
          attackerId: fu.attackerId,
          targetId: fighterId,
          rawDamage: fu.damage,
          ignoreArmor: false,
          canTriggerReflect: true,
          isDirectAttack: true,
          label: fu.label,
          effects,
          soundFlags,
        });
      }
    }
  }

  if (!checkWinner(state) && isFighterTargetable(getFighter(state, fighterId))) {
    // B. 縱橫捭闔: each living enemy with active 縱橫捭闔 recovers 1/20 (5%) of their own current maxHp
    const livingEnemies = getTargetableTeamFighters(state, oppSide);
    for (const enemy of livingEnemies) {
      if (checkWinner(state) || !isFighterTargetable(getFighter(state, fighterId))) break;
      const maneuverCount = enemy.timedModifiers.filter((m) => m.type === 'maneuver').length;
      if (maneuverCount > 0) {
        const healPerStack = Math.max(1, Math.round(enemy.maxHp / 20));
        const totalHeal = healPerStack * maneuverCount;
        if (totalHeal > 0) {
          applyHealing(state, enemy.id, totalHeal, '縱橫捭闔', effects);
        }
      }
    }
  }

  if (!checkWinner(state) && isFighterAlive(getFighter(state, fighterId))) {
    // C. 惡魔之握: reduces actor's speed by up to 8 points total and deals 1/50 max HP damage per stack on card play
    let actorNow = { ...getFighter(state, fighterId) };
    const graspMods = actorNow.timedModifiers.filter((m) => m.type === 'demon_grasp');
    const graspStacks = graspMods.reduce((sum, m) => sum + m.amount, 0);
    if (graspStacks > 0 && !blockIfDebuffImmune(state, fighterId, '惡魔之握', effects)) {
      const currentGraspSpeedDebuff = actorNow.timedModifiers
        .filter((m) => m.type === 'speed_debuff' && m.label === '惡魔之握減速')
        .reduce((sum, m) => sum + m.amount, 0);
      const speedDrop = Math.max(0, Math.min(graspStacks, 8 - currentGraspSpeedDebuff));

      if (speedDrop > 0) {
        actorNow.timedModifiers.push({
          id: nextUid('dgs'),
          label: '惡魔之握減速',
          type: 'speed_debuff',
          amount: speedDrop,
          roundsRemaining: 2,
        });
        actorNow = recalculateStats(actorNow, state.climate);
        setFighter(state, fighterId, actorNow);
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: `惡魔之握 速度-${speedDrop}`,
          tone: 'speedDown',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${actorNow.name} 出牌觸發【惡魔之握】，速度降低 ${speedDrop}（目前 ${actorNow.speed}，減速 ${currentGraspSpeedDebuff + speedDrop}/8）！`,
          oppSide
        );
      } else {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: '惡魔之握 蝕命（減速已達8點上限）',
          tone: 'debuff',
        });
        addLog(
          state.logs,
          state.round,
          'buff',
          `${actorNow.name} 出牌觸發【惡魔之握】（減速已達 8 點上限，僅造成傷害）！`,
          oppSide
        );
      }

      const fallbackEnemyId =
        getLivingTeamFighters(state, oppSide)[0]?.id ?? getTeamFighterIds(oppSide)[0];
      const graspDmgPerStack = Math.round(actorNow.maxHp / 50);
      const totalGraspDmg = graspDmgPerStack * graspMods.length;
      const graspSourceId = graspMods[0]?.sourceId ?? fallbackEnemyId;
      if (totalGraspDmg > 0) {
        applyDamageInstance({
          state,
          attackerId: graspSourceId,
          targetId: fighterId,
          rawDamage: totalGraspDmg,
          ignoreArmor: false,
          canTriggerReflect: false,
          cannotBeDodged: true,
          isDirectAttack: false,
          label: '惡魔之握 蝕命',
          effects,
          soundFlags,
        });
      }
    }
  }

  // ── Scene Climate on-card-play effects ──
  if (!checkWinner(state)) {
    // Storm「暴風雨」: whenever any fighter plays a card, all living combatants gain 1 stack of「潮濕」(2 rounds)
    if (isStormClimate(state.climate)) {
      getAllLivingCombatants(state).forEach((f) => {
        if (!isFighterTargetable(f)) return;
        addWetToFighter(state, f.id, 1, '暴風雨潮濕', 2, effects, {
          emitFx: true,
          fxText: '暴風雨 · 潮濕+1',
          triggerEyeForEye: !f.isSummon,
        });
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `場景氣候【暴風雨】肆虐！出牌激起狂雨，所有存活單位獲得 1 層「潮濕」（持續 2 回合）。`
      );
    }

    // Idiyas: lose 1/50 current HP in「永夜」, and extra 1/40 max HP in「無月暗夜」on each card play
    if (actorPreCard.charId === 'idiyas') {
      if (isEternalNight(state.climate)) {
        const curIdy = getFighter(state, fighterId);
        if (isFighterTargetable(curIdy)) {
          const eternalLoss = Math.max(1, Math.round(curIdy.hp / 50));
          applyDirectHpLoss(state, fighterId, eternalLoss, '永夜侵蝕', effects, soundFlags);
        }
      }
      if (isMoonlessNight(state.climate) && !checkWinner(state)) {
        const curIdy = getFighter(state, fighterId);
        if (isFighterTargetable(curIdy)) {
          const moonlessLoss = Math.max(1, Math.round(curIdy.maxHp / 40));
          applyDirectHpLoss(state, fighterId, moonlessLoss, '無月暗夜侵蝕', effects, soundFlags);
        }
      }
    }

    // Endarat: lose 1/50 current HP on each card play in「烈陽」
    if (actorPreCard.charId === 'endarat' && isBlazingSun(state.climate) && !checkWinner(state)) {
      const curEnd = getFighter(state, fighterId);
      if (isFighterTargetable(curEnd)) {
        const sunLoss = Math.max(1, Math.round(curEnd.hp / 50));
        applyDirectHpLoss(state, fighterId, sunLoss, '烈陽灼傷', effects, soundFlags);
      }
    }

    // Calaway: recover 1/100 missing HP on each card play in「白晝」type climate
    if (actorPreCard.charId === 'calaway' && isDayClimate(state.climate) && !checkWinner(state)) {
      const curCal = getFighter(state, fighterId);
      if (isFighterTargetable(curCal)) {
        const missingHp = Math.max(0, curCal.maxHp - curCal.hp);
        const healAmt = Math.round(missingHp / 100);
        if (healAmt > 0) {
          applyHealing(state, fighterId, healAmt, '白晝回神', effects);
        }
      }
    }

    // Manas: in「降雨」type climate (rain or storm), recover 5/1000 max HP on each card play (overheal converts to 1/2 barrier)
    if (actorPreCard.charId === 'manas' && isRainClimate(state.climate) && !checkWinner(state)) {
      const curManas = getFighter(state, fighterId);
      if (isFighterTargetable(curManas)) {
        const rainHeal = Math.max(1, Math.round((curManas.maxHp * 5) / 1000));
        applyHealing(state, fighterId, rainHeal, '降雨滋養', effects, false, true);
      }
    }

    // Kagetsuki: in「黑夜」type climate, 1/8 chance on card play to gain +1 extra action
    if (
      actorPreCard.charId === 'kagetsuki' &&
      isNightClimate(state.climate) &&
      !isMoonlessNight(state.climate) &&
      !checkWinner(state) &&
      canFighterTriggerPassive(getFighter(state, fighterId)) &&
      Math.random() < 1 / 8
    ) {
      extraActionGranted += 1;
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '黑夜連影 · 再動+1',
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `${actorPreCard.name} 藉助「黑夜」掩護（12.5% 機率），額外獲得 1 次出牌機會！`,
        side,
        fighterId
      );
    }
  }

  // Lushadela「月神，吾向您祈求」: whenever any fighter plays a card this round, trigger「冷月長明」(100% * 80% = 80% scale)
  if (!checkWinner(state)) {
    for (const fid of getAllFighterIds(state.format)) {
      if (checkWinner(state)) break;
      const lush = getFighter(state, fid);
      if (canFighterTriggerPassive(lush) && lush.charId === 'lushadela' && lush.lushadelaPrayerActive) {
        triggerLushadelaColdMoon(
          state,
          fid,
          { baseScale: 0.8, sourceLabel: '月神祈求', isRoundStart: false, consumeBoost: true },
          effects,
          soundFlags
        );
      }
    }
  }

  // Nitona「太陽庇佑」: whenever any fighter plays a card this round, restore 2% 日光能量
  if (!checkWinner(state)) {
    for (const nid of sunBlessingActiveIdsBeforeSwitch) {
      if (checkWinner(state)) break;
      const nit = getFighter(state, nid);
      if (canFighterTriggerPassive(nit) && nit.charId === 'nitona' && nit.nitonaSunBlessingActive) {
        applyHealing(state, nid, 2, '太陽庇佑', effects);
      }
    }
  }

  // Daioshuke「&&&」&「洪流」: whenever any fighter plays a card, restore 1/100 max HP
  if (!checkWinner(state)) {
    for (const did of daiPlayHealActiveIdsBeforeSwitch) {
      if (checkWinner(state)) break;
      const dai = getFighter(state, did);
      if (
        canFighterTriggerPassive(dai) &&
        ((dai.daioshukeSignalFloodRounds ?? 0) > 0 ||
          dai.timedModifiers.some((m) => m.type === 'daioshuke_play_heal'))
      ) {
        const healAmt = Math.max(1, Math.round(dai.maxHp / 100));
        applyHealing(state, did, healAmt, '電容回能＆＆＆', effects);
      }
    }
  }

  // Emit prominent speedUp/speedDown floating effects for any fighter whose speed changed during this card
  emitSpeedDeltaEffects(state, speedsBeforeCard, effects, 0);

  // Check if any team won immediately
  const finalizeCardAudio = (): CombatAudioEvent[] =>
    appendEndAudioEvents(
      state,
      aliveBefore,
      buildCardAudioEvents(
        actor,
        playedCard,
        soundFlags,
        triggeredStanceSwitch,
        cardFizzled,
        effects
      )
    );

  const immediateWinner = checkWinner(state);
  if (immediateWinner) {
    activeCardKarmaTracker = null;
    state.winner = immediateWinner;
    addLog(
      state.logs,
      state.round,
      'ko',
      immediateWinner === 'DRAW'
        ? '雙方全滅！平手收場！'
        : `勝負已分！${immediateWinner === 'left' ? '左方小隊' : '右方小隊'}獲得勝利！`
    );
    return { nextState: state, effects, soundHint: 'ko', audioEvents: finalizeCardAudio() };
  }

  // Check if Idiyas now holds 4 White Shadow cards -> auto unleash all 4!
  if (unleashWhiteShadowIfFull(state, fighterId, effects, soundFlags)) {
    const burstWinner = checkWinner(state);
    if (burstWinner) {
      activeCardKarmaTracker = null;
      state.winner = burstWinner;
      addLog(
        state.logs,
        state.round,
        'ko',
        burstWinner === 'DRAW'
          ? '雙方全滅！平手收場！'
          : `勝負已分！${burstWinner === 'left' ? '左方小隊' : '右方小隊'}獲得勝利！`
      );
      return { nextState: state, effects, soundHint: 'ko', audioEvents: finalizeCardAudio() };
    }
  }

  // Finalize Karma card-damage tracking, attacker curse & reactive interrupt detection
  activeCardKarmaTracker = null;
  if (cardKarmaTracker.consumedKarmaAttackCurse && isFighterAlive(getFighter(state, fighterId))) {
    const clearedActor = { ...getFighter(state, fighterId), karmaAttackCurseActive: false };
    setFighter(state, fighterId, clearedActor);
  }
  if (cardKarmaTracker.consumedLuoDmgHalved && isFighterAlive(getFighter(state, fighterId))) {
    const curAtt = getFighter(state, fighterId);
    const prevTimers =
      curAtt.luoDmgHalvedTimers && curAtt.luoDmgHalvedTimers.length > 0
        ? curAtt.luoDmgHalvedTimers
        : Array.from({ length: curAtt.luoNextDmgHalvedStacks ?? 0 }, () => 2);
    const nextTimers = prevTimers.slice(1);
    setFighter(state, fighterId, {
      ...curAtt,
      luoDmgHalvedTimers: nextTimers,
      luoNextDmgHalvedStacks: nextTimers.length,
    });
  }

  // Karma passive curse: opponents who attacked Karma are cursed (-2/10 damage on their next attack)
  const attackedEnemyKarma = Array.from(cardKarmaTracker.attackedTargetIds).some((tid) => {
    const t = getFighter(state, tid);
    return Boolean(t && !t.isSummon && t.charId === 'karma' && t.side !== side);
  });
  if (attackedEnemyKarma && isFighterAlive(getFighter(state, fighterId))) {
    if (!blockIfDebuffImmune(state, fighterId, '業之詛咒', effects)) {
      const cursedActor = { ...getFighter(state, fighterId), karmaAttackCurseActive: true };
      setFighter(state, fighterId, cursedActor);
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: '業之詛咒 · 下次攻-20%',
        tone: 'debuff',
      });
      addLog(
        state.logs,
        state.round,
        'buff',
        `🖤 ${cursedActor.name} 攻擊了「業」而受到詛咒，下次攻擊的傷害將降低 20%！`,
        oppSide
      );
      triggerKarmaEyeForEye(state, fighterId, { kind: 'karma_attack_curse' }, effects);
    }
  }

  for (const [fidKey, totalDmg] of Object.entries(cardKarmaTracker.cardDamageTakenByFighter)) {
    const fid = fidKey as CombatantId;
    const hitTarget = getFighter(state, fid);
    if ((totalDmg ?? 0) > 0 && hitTarget && !hitTarget.isSummon && isFighterAlive(hitTarget)) {
      const hitFighter = { ...hitTarget, lastCardDamageTaken: totalDmg ?? 0 };
      setFighter(state, fid, hitFighter);
    }
  }

  // Karma「惡神降臨」lock countdown on subsequent Karma play opportunities
  if (
    !actorPreCard.isSummon &&
    actorPreCard.charId === 'karma' &&
    playedCard.defId !== 'karma_evil_god_descent' &&
    isFighterAlive(getFighter(state, fighterId))
  ) {
    const curKarma = { ...getFighter(state, fighterId) };
    if (curKarma.karmaDescentLockPlays > 0) {
      curKarma.karmaDescentLockPlays = Math.max(0, curKarma.karmaDescentLockPlays - 1);
      setFighter(state, fighterId, curKarma);
    }
  }

  // Detect enemy Karma reactive counter-play triggers ("每當隊友遭受對手卡牌攻擊時，他能出一張牌")
  const triggeredKarmaIds: FighterId[] = [];
  if (actorPreCard.charId !== 'karma' && cardKarmaTracker.attackedTargetIds.size > 0) {
    const livingEnemyKarmas = getTargetableTeamFighters(state, oppSide).filter(
      (f) => f.charId === 'karma' && f.hand.length > 0
    );
    for (const enemyKarma of livingEnemyKarmas) {
      const teammateAttacked = Array.from(cardKarmaTracker.attackedTargetIds).some((tid) => {
        const t = getFighter(state, tid);
        return Boolean(t && !t.isSummon && t.side === enemyKarma.side && tid !== enemyKarma.id);
      });
      if (teammateAttacked) {
        triggeredKarmaIds.push(enemyKarma.id as FighterId);
      }
    }
  }

  // Check if actor died/imprisoned mid-turn (e.g. reflected/self-hit) or emptied hand -> round/turn progression
  const updatedActor = getFighter(state, fighterId);
  const holdRoundEnd = isFighterTargetable(updatedActor) ? getHoldCardRoundEndInfo(updatedActor) : null;
  const shouldEndRound =
    isFighterTargetable(updatedActor) &&
    ((updatedActor.hand.length === 0 && updatedActor.charId !== 'luoluowei') ||
      Boolean(holdRoundEnd));

  if (actorPreCard.charId === 'karma' || state.interruptedTurnContext) {
    if (shouldEndRound) {
      if (holdRoundEnd) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: holdRoundEnd.fxText,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `${holdRoundEnd.logMessage}，第 ${state.round} 回合結束！`,
          side,
          fighterId
        );
      } else {
        addLog(
          state.logs,
          state.round,
          'system',
          `${updatedActor.name} 手牌已出完，第 ${state.round} 回合結束！`,
          side,
          fighterId
        );
      }
      advanceRound(state, effects, soundFlags);
      if (state.winner) {
        addLog(
          state.logs,
          state.round,
          'ko',
          state.winner === 'DRAW'
            ? '雙方全滅！平手收場！'
            : `勝負已分！${state.winner === 'left' ? '左方小隊' : '右方小隊'}獲得勝利！`
        );
        return { nextState: state, effects, soundHint: 'ko', audioEvents: finalizeCardAudio() };
      }
    } else {
      resolveNextKarmaOrResumeTurn(state, effects, soundFlags);
      if (state.winner) {
        addLog(
          state.logs,
          state.round,
          'ko',
          state.winner === 'DRAW'
            ? '雙方全滅！平手收場！'
            : `勝負已分！${state.winner === 'left' ? '左方小隊' : '右方小隊'}獲得勝利！`
        );
        return { nextState: state, effects, soundHint: 'ko', audioEvents: finalizeCardAudio() };
      }
    }
  } else if (triggeredKarmaIds.length > 0) {
    const remaining = state.actionsRemaining - 1 + extraActionGranted;
    const nextTotal = state.actionsTotalThisTurn + (extraActionGranted > 0 ? extraActionGranted : 0);
    if (shouldEndRound) {
      if (holdRoundEnd) {
        effects.push({
          id: nextUid('fx'),
          fighterId,
          side,
          text: holdRoundEnd.fxText,
          tone: 'buff',
        });
        addLog(
          state.logs,
          state.round,
          'system',
          `${holdRoundEnd.logMessage}（待惡神指引反擊結算後結束本回合）`,
          side,
          fighterId
        );
      } else if (!triggeredStanceSwitch) {
        addLog(
          state.logs,
          state.round,
          'system',
          `${updatedActor.name} 手牌已出完（待惡神指引反擊結算後結束本回合）`,
          side,
          fighterId
        );
      }
    }
    state.interruptedTurnContext = {
      resumeFighterId: fighterId,
      resumeSide: side,
      resumeActionsRemaining: Math.max(0, remaining),
      resumeActionsTotalThisTurn: nextTotal,
      pendingRoundEnd: shouldEndRound,
      pendingEndTurn: !isFighterTargetable(updatedActor) || (!shouldEndRound && remaining <= 0),
    };
    state.karmaInterruptQueue.push(...triggeredKarmaIds);
    resolveNextKarmaOrResumeTurn(state, effects, soundFlags);
  } else if (!isFighterTargetable(updatedActor)) {
    advanceTurnToNextLivingFighter(state, fighterId, effects);
  } else if (shouldEndRound) {
    if (holdRoundEnd) {
      effects.push({
        id: nextUid('fx'),
        fighterId,
        side,
        text: holdRoundEnd.fxText,
        tone: 'buff',
      });
      addLog(
        state.logs,
        state.round,
        'system',
        `${holdRoundEnd.logMessage}，第 ${state.round} 回合結束！`,
        side,
        fighterId
      );
    } else if (!triggeredStanceSwitch) {
      addLog(
        state.logs,
        state.round,
        'system',
        `${updatedActor.name} 手牌已出完，第 ${state.round} 回合結束！`,
        side,
        fighterId
      );
    }
    advanceRound(state, effects, soundFlags);

    if (state.winner) {
      addLog(
        state.logs,
        state.round,
        'ko',
        state.winner === 'DRAW'
          ? '雙方全滅！平手收場！'
          : `勝負已分！${state.winner === 'left' ? '左方小隊' : '右方小隊'}獲得勝利！`
      );
      return { nextState: state, effects, soundHint: 'ko', audioEvents: finalizeCardAudio() };
    }
  } else {
    // Normal turn flow
    const remaining = state.actionsRemaining - 1 + extraActionGranted;
    if (remaining > 0) {
      state.actionsRemaining = remaining;
      if (extraActionGranted > 0) {
        state.actionsTotalThisTurn += extraActionGranted;
      }
    } else {
      advanceTurnToNextLivingFighter(state, fighterId, effects);
    }
  }

  syncSelectedTargets(state);

  const soundHint: PlayCardOutcome['soundHint'] = soundFlags.parry
    ? 'parry'
    : soundFlags.heavy
      ? 'heavySlash'
      : soundFlags.slash
        ? 'slash'
        : 'buff';

  return { nextState: state, effects, soundHint, audioEvents: finalizeCardAudio() };
}

const MAX_CELESA_SUMMONS = 3;

const SUMMON_TIER_RANK: Record<SummonKind, number> = {
  turret: 1,
  tank: 2,
  ultimate_weapon: 3,
};

type DeploySummonResult =
  | { status: 'spawned'; unit: PlayerState }
  | { status: 'replaced'; unit: PlayerState; replaced: PlayerState }
  | { status: 'healed'; unit: PlayerState }
  | { status: 'blocked' };

function deployCelesaSummonWithCap(
  state: BattleState,
  ownerId: CombatantId,
  kind: SummonKind,
  sourceLabel: string,
  effects: FloatingEffect[]
): DeploySummonResult {
  const livingSummons = getOwnerLivingSummons(state, ownerId);
  if (livingSummons.length < MAX_CELESA_SUMMONS) {
    const unit = spawnCelesaSummon(state, ownerId, kind, effects);
    syncSelectedTargets(state);
    return { status: 'spawned', unit };
  }

  const newRank = SUMMON_TIER_RANK[kind];
  const lowerSummons = livingSummons
    .filter((s) => SUMMON_TIER_RANK[s.summonKind ?? 'turret'] < newRank)
    .sort((a, b) => {
      const rankDiff =
        SUMMON_TIER_RANK[a.summonKind ?? 'turret'] - SUMMON_TIER_RANK[b.summonKind ?? 'turret'];
      if (rankDiff !== 0) return rankDiff;
      if (a.hp !== b.hp) return a.hp - b.hp;
      return (a.summonRoundsRemaining ?? 999) - (b.summonRoundsRemaining ?? 999);
    });

  if (lowerSummons.length > 0) {
    const victim = lowerSummons[0];
    effects.push({
      id: nextUid('fx'),
      fighterId: victim.id,
      side: victim.side,
      text: `被【${CELESA_SUMMON_META[kind].name}】替換`,
      tone: 'buff',
    });
    removeSummonFromState(state, victim.id);
    const unit = spawnCelesaSummon(state, ownerId, kind, effects);
    syncSelectedTargets(state);
    return { status: 'replaced', unit, replaced: victim };
  }

  const sameTierSummons = livingSummons
    .filter((s) => (s.summonKind ?? 'turret') === kind)
    .sort((a, b) => {
      const ratioDiff = a.hp / Math.max(1, a.maxHp) - b.hp / Math.max(1, b.maxHp);
      if (ratioDiff !== 0) return ratioDiff;
      return a.hp - b.hp;
    });

  if (sameTierSummons.length > 0) {
    const target = sameTierSummons[0];
    const missingHp = Math.max(0, target.maxHp - target.hp);
    if (missingHp > 0) {
      applyHealing(state, target.id, missingHp, `${sourceLabel}·滿血整補`, effects, true);
    } else {
      effects.push({
        id: nextUid('fx'),
        fighterId: target.id,
        side: target.side,
        text: `生命已滿 (${target.maxHp})`,
        tone: 'heal',
      });
    }
    return { status: 'healed', unit: getFighter(state, target.id) };
  }

  return { status: 'blocked' };
}

function getCelesaLegionStrikeKind(tactics: number): SummonKind | null {
  if (tactics >= 7) return 'ultimate_weapon';
  if (tactics >= 5) return 'tank';
  if (tactics >= 2) return 'turret';
  return null;
}

function canCelesaLegionStrikeAct(state: BattleState, ownerId: CombatantId, tactics: number): boolean {
  const kind = getCelesaLegionStrikeKind(tactics);
  if (!kind) return false;
  const livingSummons = getOwnerLivingSummons(state, ownerId);
  if (livingSummons.length < MAX_CELESA_SUMMONS) return true;
  const newRank = SUMMON_TIER_RANK[kind];
  if (livingSummons.some((s) => SUMMON_TIER_RANK[s.summonKind ?? 'turret'] < newRank)) {
    return true;
  }
  return livingSummons.some((s) => (s.summonKind ?? 'turret') === kind && s.hp < s.maxHp);
}

function spawnCelesaSummon(
  state: BattleState,
  ownerId: CombatantId,
  kind: SummonKind,
  effects: FloatingEffect[]
): PlayerState {
  const owner = getFighter(state, ownerId);
  const meta = CELESA_SUMMON_META[kind];
  const summonId = nextUid(`summon_${kind}`) as CombatantId;

  let hpMult = 0.1;
  let atkMult = 0.1;
  let spdMult = 1;
  let roundsRemaining: number | null = 2;

  if (kind === 'tank') {
    hpMult = 0.2;
    atkMult = 0.3;
    spdMult = 1.2;
    roundsRemaining = 3;
  } else if (kind === 'ultimate_weapon') {
    hpMult = 0.4;
    atkMult = 0.6;
    spdMult = 1.4;
    roundsRemaining = null;
  }

  const maxHp = Math.max(1, Math.round(owner.maxHp * hpMult));
  const baseAtk = Math.max(1, Math.round(owner.atk * atkMult));
  const baseSpeed = Math.max(1, Math.round(owner.speed * spdMult * 100) / 100);

  const deck = buildDeckFromSpecs(meta.deck);
  const hand = deck.splice(0, meta.maxHandSize);

  const rawSummon: PlayerState = {
    id: summonId,
    slot: owner.slot,
    side: owner.side,
    charId: 'celesa',
    isSummon: true,
    summonKind: kind,
    summonOwnerId: ownerId as FighterId,
    summonPendingActivation: true,
    summonRoundsRemaining: roundsRemaining,
    benched: false,
    name: meta.name,
    title: '機械召喚物',
    portraitUrl: meta.portraitUrl,
    accentColor: '#EF4444',
    hp: maxHp,
    maxHp,
    atk: baseAtk,
    baseAtk,
    speed: baseSpeed,
    baseSpeed,
    pendingSpeedBuffs: [],
    armor: 0,
    baseArmorClearedThisRound: true,
    sotetsuArmorLostRemainder: 0,
    sotetsuHealRecorded: 0,
    halfDamageShieldStacks: 0,
    iaiParryStacks: 0,
    weigoStacks: 0,
    dodgeStacks: 0,
    shadowPassiveUsedThisRound: false,
    bladeRecords: [],
    tenkoRecords: [],
    pendingFollowUps: [],
    marchStacks: 0,
    eagleEyeStacks: 0,
    rapidFireStacks: 0,
    timeRotationStacks: 0,
    rememberPlayedCardsThisRound: false,
    rememberedCardUids: [],
    lastVisionType: null,
    shulkPendingDoubleSpeed: false,
    shulkDoubleSpeedActive: false,
    shulkPendingFreeSwap: false,
    shulkFreeSwapActive: false,
    shulkJumpDodgeCharges: 0,
    shulkJumpDeputyCharges: 0,
    shulkPendingShield: false,
    shulkShieldCharges: 0,
    shulkPendingSlashBoost: false,
    shulkSlashBoostActive: false,
    shulkPendingStun: false,
    shulkStunCharges: 0,
    liWaterShieldCharges: 0,
    discardSpeedBoostActive: false,
    excludedNextRoundCardUids: [],
    stunSkipActions: 0,
    lastCardDamageTaken: 0,
    karmaBloodDebtBonus: 0,
    karmaEyeForEyeCharges: 0,
    karmaCurseVulnStacks: 0,
    karmaBoneArmor: 0,
    karmaBoneAtkStacks: 0,
    karmaBoneAtkPct: 0,
    karmaAttackCurseActive: false,
    karmaDescentLockPlays: 0,
    karmaDeathTriggered: false,
    manasReviveRainCooldown: 0,
    manasReviveUsed: false,
    manasForestGuideUses: 0,
    manasStreamUses: 0,
    manasStreamArmor: 0,
    lushadelaMoonBoostCount: 0,
    lushadelaPrayerActive: false,
    ailanRevivesRemaining: 0,
    ailanDeathErosionStacks: 0,
    ailanDeathPriceAtkBoostPct: 0,
    ailanPendingReviveRounds: 0,
    ailanPendingCoffinAoE: false,
    ailanPendingReincarnation: false,
    ailanNextReviveReincarnation: false,
    ailanNextReviveCoffin: false,
    ailanDaylilyPrimed: false,
    ailanNightClimateCount: 0,
    imprisonedByAilanId: null,
    celesaTacticsStacks: 0,
    celesaBonusActionUsedThisTurn: false,
    celesaRetreatDrCharges: 0,
    ineOpeningStacks: 0,
    ineIntoArrayStacks: 0,
    ineMeteorRounds: 0,
    ineFreeDiscardUsedThisAction: false,
    nextPlayFumble: false,
    luoDelusionCharges: 0,
    luoFreeSwapPending: false,
    luoFreeSwapActive: false,
    luoDoubleGuessNext: false,
    luoNextDmgHalvedStacks: 0,
    luoDmgHalvedTimers: [],
    luoFreeDiscardUsedThisAction: false,
    luoEliminateWrongNext: false,
    luoEliminatedGuessByCardUid: {},
    capacitorSlots: [],
    daioshukeExtraPlayNext: false,
    daioshukeBonusActionActiveThisTurn: false,
    daioshukeSignalFloodRounds: 0,
    daioshukeFloodBonusUsedThisTurn: false,
    daioshukeFreeSwapPending: false,
    daioshukeFreeSwapActive: false,
    vaChaosAtkBuffs: [],
    bleedStacks: 0,
    poisonStacks: 0,
    timedModifiers: [],
    hand,
    deck,
    stats: {
      cardsPlayed: 0,
      totalDamageDealt: 0,
      totalDamageBlocked: 0,
      parriesTriggered: 0,
      totalDamageTaken: 0,
      reflectDamageDealt: 0,
    },
  };

  const recalced = recalculateStats(rawSummon, state.climate);
  setFighter(state, summonId, recalced);
  if (state.negativeFighters && hasLivingAnastasiaOnField(state)) {
    state.negativeSummons = {
      ...(state.negativeSummons ?? {}),
      [summonId]: buildNegativeMirrorCombatant(recalced),
    };
  }
  effects.push({
    id: nextUid('fx'),
    fighterId: ownerId,
    side: owner.side,
    text: `召喚 ${meta.name}！`,
    tone: 'buff',
  });
  return recalced;
}

function resolveSummonLineTargetId(
  state: BattleState,
  enemySide: PlayerSide,
  line: 'vanguard' | 'backline',
  fallbackId?: CombatantId
): CombatantId | null {
  const selectableAll = getTargetableEnemyCombatants(state, enemySide);
  if (selectableAll.length === 0) return null;

  if (state.format === '2v2') {
    const desiredSlot = line === 'vanguard' ? 0 : 1;
    const slotFighter = getTeamFighterIds(enemySide, '2v2')
      .map((id) => getFighter(state, id))
      .find((f) => isFighterTargetable(f) && f.slot === desiredSlot);
    if (slotFighter) {
      if (isCombatantSelectableAsEnemyTarget(state, slotFighter)) {
        return slotFighter.id;
      }
      if (slotFighter.charId === 'celesa') {
        const summons = getOwnerLivingSummons(state, slotFighter.id);
        if (summons.length > 0) {
          if (fallbackId && summons.some((s) => s.id === fallbackId)) return fallbackId;
          return summons[0].id;
        }
      }
    }
  }

  if (fallbackId && selectableAll.some((c) => c.id === fallbackId)) {
    return fallbackId;
  }
  return getDefaultTargetId(state, getEnemySide(enemySide));
}

/**
 * Selects an enemy target in 2v2 (both Vanguard and Deputy can be freely targeted).
 */
export function pickAiTarget(state: BattleState, attackerId: CombatantId): CombatantId {
  const actor = getFighter(state, attackerId);
  if (!actor) return getDefaultTargetId(state, 'right');
  if (isAnastasiaFrontMode(actor) && state.negativeFighters) {
    const negSelectable = getTargetableNegativeEnemyCombatants(state, getEnemySide(actor.side));
    if (negSelectable.length > 0) {
      return [...negSelectable].sort((a, b) => {
        const aNit = a.charId === 'nitona' ? 0 : 1;
        const bNit = b.charId === 'nitona' ? 0 : 1;
        if (aNit !== bNit) return aNit - bNit;
        return a.hp - b.hp;
      })[0].id;
    }
    return getDefaultNegativeTargetId(state, actor.side);
  }
  const selectable = getTargetableEnemyCombatants(state, getEnemySide(actor.side));
  if (selectable.length === 0) return getDefaultTargetId(state, actor.side);
  if (state.format !== '2v2') {
    const summonsFirst = selectable.find((c) => c.isSummon);
    return summonsFirst ? summonsFirst.id : selectable[0].id;
  }
  const vanguard = selectable.find((e) => !e.isSummon && e.slot === 0);
  const deputy = selectable.find((e) => !e.isSummon && e.slot === 1);
  const enemySummons = selectable.filter((e) => e.isSummon);

  // Shulk with Jump deputy charges gains +20% damage against enemy deputy
  if (actor.charId === 'shulk' && actor.shulkJumpDeputyCharges > 0 && deputy) {
    if (!vanguard || deputy.hp <= vanguard.hp) return deputy.id;
  }
  if (!vanguard && enemySummons.length > 0) {
    return [...enemySummons].sort((a, b) => a.hp - b.hp)[0].id;
  }
  if (deputy && vanguard && deputy.hp <= 220 && vanguard.hp > 350) {
    return deputy.id;
  }
  if (vanguard) return vanguard.id;
  return selectable[0].id;
}

/**
 * Decides whether AI should spend 1 action to swap Vanguard and Deputy positions.
 */
export function shouldAiSwapPositions(state: BattleState, fighterId: CombatantId): boolean {
  if (fighterId.startsWith('summon_')) return false;
  if (!canSwapTeamPositions(state, fighterId as FighterId)) return false;
  if (state.logs[0]?.message.includes('退為副將')) return false;
  const actor = getFighter(state, fighterId);
  const orderedIds = getOrderedTeamFighterIds(state, actor.side);
  const vanguard = getFighter(state, orderedIds[0]);
  const deputy = getFighter(state, orderedIds[1]);
  if (!isFighterTargetable(vanguard) || !isFighterTargetable(deputy)) return false;
  if (vanguard.charId === 'endarat' && vanguard.stance === 'knight') return false;
  return vanguard.hp < 320 && deputy.hp > vanguard.hp * 2 && deputy.hp >= 650;
}

/**
 * Decides whether AI should forfeit play when holding only「墮落」or when no enemy is targetable.
 */
export function shouldAiPassTurn(state: BattleState, fighterId: CombatantId): boolean {
  if (!canPassTurn(state, fighterId)) return false;
  if (isKagetsukiMoonlessBlocked(state, fighterId)) return true;
  const ai = getFighter(state, fighterId);
  if (ai.hand.length === 0) return true;
  if (ai.hand.length > 0 && ai.hand.every((c) => isCardBlockedByPyramid(c))) return true;
  if (!ai.isSummon && ai.charId === 'vivian_anastasia') {
    if (ai.hand.some((c) => isTwinCardPlayable(state, ai, c))) {
      return false;
    }
    const discardUids = pickAiDiscardUids(state, fighterId);
    if (discardUids && discardUids.length > 0) {
      return false;
    }
    return true;
  }
  if (getTargetableEnemyCombatants(state, getEnemySide(ai.side)).length === 0) {
    // Only skip if AI has no playable self-buff / non-enemy card
    return ai.hand.every((c) => isCardBlockedByPyramid(c) || isEnemyTargetingCardDef(c.defId));
  }
  return !(ai.stance === 'knight' && ai.hp <= 220);
}

/**
 * Computes tactical AI card choice for single-player vs AI mode.
 */
function fighterHasDebuffs(p: PlayerState): boolean {
  return (
    p.bleedStacks > 0 ||
    p.poisonStacks > 0 ||
    p.timedModifiers.some(
      (m) =>
        m.type === 'speed_debuff' ||
        m.type === 'heal_reduction' ||
        m.type === 'demon_grasp' ||
        m.type === 'wet'
    )
  );
}

/**
 * Selects the optimal living ally target for AI Idiyas support cards (祈禱 / 禱告).
 */
export function pickAiAllyTarget(
  state: BattleState,
  casterId: FighterId,
  cardDefId: string
): FighterId {
  const caster = getFighter(state, casterId);
  const allies = getLivingTeamFighters(state, caster.side);
  if (allies.length <= 1) return casterId;

  if (
    cardDefId === 'idy_prayer' ||
    cardDefId === 'manas_fallen_leaves' ||
    cardDefId === 'manas_forest_guide' ||
    cardDefId === 'manas_along_stream' ||
    cardDefId === 'manas_white_blossom'
  ) {
    // Prefer most injured ally; if everyone is full HP, target vanguard (slot 0) to stack barrier/armor/vitality
    return [...allies].sort((a, b) => {
      const missDiff = b.maxHp - b.hp - (a.maxHp - a.hp);
      return missDiff !== 0 ? missDiff : a.slot - b.slot;
    })[0].id as FighterId;
  }

  if (cardDefId === 'va_otherworld_support') {
    // Prefer ally (including self) with the largest missing HP in the Negative Battlefield
    return [...allies].sort((a, b) => {
      const negA = getNegativeFighter(state, a.id);
      const negB = getNegativeFighter(state, b.id);
      const missA = negA && negA.hp > 0 ? negA.maxHp - negA.hp : -1;
      const missB = negB && negB.hp > 0 ? negB.maxHp - negB.hp : -1;
      return missB !== missA ? missB - missA : a.slot - b.slot;
    })[0].id as FighterId;
  }

  if (cardDefId === 'manas_seed_of_hope') {
    // Prefer vanguard (slot 0) or teammate without debuff immunity
    const unprotected = allies.filter((f) => !hasDebuffImmunity(f));
    const pool = unprotected.length > 0 ? unprotected : allies;
    return [...pool].sort((a, b) => a.slot - b.slot)[0].id as FighterId;
  }

  if (cardDefId === 'idy_supplication') {
    const scoreDebuff = (f: PlayerState) =>
      f.bleedStacks +
      f.poisonStacks * 2 +
      f.timedModifiers.filter(
        (m) =>
          m.type === 'speed_debuff' ||
          m.type === 'heal_reduction' ||
          m.type === 'demon_grasp' ||
          m.type === 'wet'
      ).length *
        3;
    return [...allies].sort((a, b) => scoreDebuff(b) - scoreDebuff(a))[0].id as FighterId;
  }

  return casterId;
}

/**
 * Computes tactical AI card choice for single-player vs AI mode.
 */
export function pickAiCard(
  state: BattleState,
  fighterId: CombatantId = state.activeFighterId,
  targetId: CombatantId = getDefaultTargetId(state, getFighter(state, fighterId).side)
): string | null {
  const ai = getFighter(state, fighterId);
  const opp = getFighter(state, targetId);
  if (!ai || ai.hand.length === 0) return null;

  // Summon AI priorities
  if (ai.isSummon) {
    const highArtillery = ai.hand.find((c) => c.defId === 'summon_high_artillery');
    if (highArtillery) return highArtillery.uid;
    const mortar = ai.hand.find((c) => c.defId === 'summon_mortar_fire');
    if (mortar) return mortar.uid;
    const t75 = ai.hand.find((c) => c.defId === 'summon_t75_mg');
    if (t75) return t75.uid;
    const suppress = ai.hand.find((c) => c.defId === 'summon_suppress_fire');
    if (suppress) return suppress.uid;
    const mg = ai.hand.find((c) => c.defId === 'summon_mg_strafe');
    if (mg) return mg.uid;
    const selfDestruct = ai.hand.find((c) => c.defId === 'summon_self_destruct');
    if (selfDestruct) return selfDestruct.uid;
    return ai.hand[0].uid;
  }

  const hasCard = (defId: string) => ai.hand.find((c) => c.defId === defId);
  const hasDebuffs = fighterHasDebuffs(ai);
  const allies = getLivingTeamFighters(state, ai.side);

  // 1. Cleanse & extra action if debuffed or just tempo
  const sakura = hasCard('aki_sakura');
  if (sakura && (hasDebuffs || ai.hand.length > 1)) return sakura.uid;

  const supplication = hasCard('idy_supplication');
  if (supplication && allies.some((a) => fighterHasDebuffs(a))) return supplication.uid;

  // 2. Endarat AI priorities
  const claimLife = hasCard('end_claim_life');
  if (claimLife && !ai.timedModifiers.some((m) => m.type === 'claim_life')) return claimLife.uid;

  const maneuver = hasCard('end_maneuver');
  if (maneuver && !ai.timedModifiers.some((m) => m.type === 'maneuver')) return maneuver.uid;

  const march = hasCard('end_march');
  if (march && (ai.hand.some((c) => c.category === 'attack') || ai.hand.length > 1)) return march.uid;

  const nightSlash = hasCard('end_night_slash');
  if (nightSlash) return nightSlash.uid;

  const highSpeed = hasCard('end_high_speed_assassinate');
  const highSpeedEst = Math.max(0, Math.round(ai.atk * 1.5 + (ai.speed - 40) * 7));
  if (highSpeed && (ai.speed >= 43 || ai.speed < 36 || opp.hp <= highSpeedEst)) return highSpeed.uid;

  const hellCleave = hasCard('end_hell_cleave');
  if (hellCleave) return hellCleave.uid;

  const demonGrasp = hasCard('end_demon_grasp');
  if (demonGrasp) return demonGrasp.uid;

  const fall = hasCard('end_fall');
  if (fall && ai.stance === 'knight' && ai.hp <= 220 && ai.hand.length <= 2) return fall.uid;

  // 3. Akatsuki 心合 / 鋒刃 AI priorities
  const weigo = hasCard('aki_weigo');
  const battou = hasCard('aki_battou');
  if (weigo && battou) return weigo.uid;

  const tenko = hasCard('aki_tenko');
  const fullMoon = hasCard('aki_full_moon');
  const chasingFlash = hasCard('aki_chasing_flash');
  if (tenko && fullMoon) return tenko.uid;
  if (fullMoon && (ai.tenkoRecords.some((r) => r.hitsRemaining > 0) || ai.hp < ai.maxHp * 0.85)) {
    return fullMoon.uid;
  }
  if (chasingFlash && ai.tenkoRecords.some((r) => r.totalDamage > 0)) return chasingFlash.uid;

  const edgeRelease = hasCard('aki_edge_release');
  if (edgeRelease && ai.hand.length <= 2 && ai.stance === 'shinai') return edgeRelease.uid;

  const shiniten = hasCard('aki_shiniten');
  if (shiniten && ai.hand.length === 1 && ai.hp < ai.maxHp * 0.4) return shiniten.uid;

  // 4. Idiyas Miracle & Prayer
  const prayer = hasCard('idy_prayer');
  if (prayer && allies.some((a) => a.hp <= a.maxHp - 180)) return prayer.uid;

  const miracle = hasCard('idy_miracle');
  if (miracle && ai.hand.length >= 3) return miracle.uid;

  // 5. War spirit / Mist
  const warSpirit = hasCard('sot_warspirit');
  if (warSpirit) return warSpirit.uid;
  const mist = hasCard('kag_mist');
  if (mist) return mist.uid;

  // 6. Ultimates
  const shunpo = hasCard('kag_shunpo');
  if (shunpo && opp.bleedStacks + opp.poisonStacks >= 2) return shunpo.uid;

  const mountain = hasCard('sot_mountain');
  if (mountain && ai.armor >= 25) return mountain.uid;

  // 7. Strong attacks
  const threeStep = hasCard('aki_three_step');
  if (threeStep && (opp.armor >= 10 || opp.hp >= 400)) return threeStep.uid;

  const lance = hasCard('idy_lance');
  if (lance) return lance.uid;
  const shieldBash = hasCard('idy_shield_bash');
  if (shieldBash) return shieldBash.uid;
  if (supplication) return supplication.uid;
  if (prayer) return prayer.uid;

  // 8. Buffs / Defense
  const ironwall = hasCard('sot_ironwall');
  if (ironwall && ai.armor < 30) return ironwall.uid;
  const iaiFlash = hasCard('aki_iai_flash');
  if (iaiFlash && (ai.iaiParryStacks === 0 || ai.iaiParryStacks >= 3)) return iaiFlash.uid;

  if (battou) return battou.uid;
  if (fullMoon) return fullMoon.uid;
  if (chasingFlash) return chasingFlash.uid;

  const ambush = hasCard('kag_ambush');
  if (ambush && ai.speed > opp.speed) return ambush.uid;

  // 9. Calaway AI priorities
  const luckyShot = hasCard('cal_lucky_shot');
  if (luckyShot && (ai.eagleEyeStacks < 3 || ai.rapidFireStacks < 3)) return luckyShot.uid;

  const lifeAndDeath = hasCard('cal_life_and_death');
  if (lifeAndDeath && ai.hp <= (ai.maxHp * 2) / 3) return lifeAndDeath.uid;

  const calFire = hasCard('cal_fire');
  const calAim = hasCard('cal_aim');
  const calReload = hasCard('cal_reload');
  const calGallop = hasCard('cal_gallop');

  const potentialBurst = ai.eagleEyeStacks * ai.rapidFireStacks * 50;
  if (
    calFire &&
    ((ai.eagleEyeStacks > 0 && ai.rapidFireStacks > 0 && potentialBurst >= opp.hp) ||
      (ai.eagleEyeStacks >= 3 && ai.rapidFireStacks >= 3) ||
      (ai.eagleEyeStacks > 0 && ai.rapidFireStacks > 0 && !calAim && !calReload && !lifeAndDeath))
  ) {
    return calFire.uid;
  }

  if (calGallop && (hasDebuffs || opp.timedModifiers.length > 0 || opp.iaiParryStacks > 0)) {
    return calGallop.uid;
  }

  if (calAim && calReload && ai.eagleEyeStacks < 3 && ai.rapidFireStacks < 3) {
    return ai.eagleEyeStacks <= ai.rapidFireStacks ? calAim.uid : calReload.uid;
  }
  if (calAim && ai.eagleEyeStacks < 3) return calAim.uid;
  if (calReload && ai.rapidFireStacks < 3) return calReload.uid;
  if (lifeAndDeath) return lifeAndDeath.uid;
  if (calGallop) return calGallop.uid;
  if (calAim) return calAim.uid;
  if (calReload) return calReload.uid;

  // 10. Yuyuchen AI priorities
  const infiniteRealm = hasCard('yuy_infinite_realm');
  if (infiniteRealm) return infiniteRealm.uid;

  const quadrantSeal = hasCard('yuy_quadrant_seal');
  if (
    quadrantSeal &&
    (ai.timeRotationStacks < 5 || (ai.timeRotationStacks >= 5 && ai.hp <= ai.maxHp * 0.65))
  ) {
    return quadrantSeal.uid;
  }

  const flashStrike = hasCard('yuy_flash_strike');
  if (flashStrike && ai.timeRotationStacks >= 4) return flashStrike.uid;

  const eternalDuel = hasCard('yuy_eternal_duel');
  if (eternalDuel && ai.timeRotationStacks >= 3) return eternalDuel.uid;

  const transcend = hasCard('yuy_transcend');
  if (transcend && ai.timeRotationStacks >= 4 && ai.hp < ai.maxHp * 0.6) return transcend.uid;

  const abstract = hasCard('yuy_abstract');
  if (abstract) return abstract.uid;

  const longTerm = hasCard('yuy_long_term');
  if (longTerm && !ai.rememberPlayedCardsThisRound && ai.hand.length >= 2) return longTerm.uid;

  if (flashStrike) return flashStrike.uid;
  if (eternalDuel) return eternalDuel.uid;
  if (quadrantSeal) return quadrantSeal.uid;
  if (transcend && ai.timeRotationStacks > 0) return transcend.uid;

  // 11. Shulk AI priorities
  const shulkSpeed = hasCard('shulk_speed');
  if (shulkSpeed && !ai.shulkPendingDoubleSpeed) return shulkSpeed.uid;

  const shulkBuster = hasCard('shulk_buster');
  if (shulkBuster && !ai.shulkPendingSlashBoost) return shulkBuster.uid;

  const shulkSmash = hasCard('shulk_smash');
  if (shulkSmash && !ai.shulkPendingStun) return shulkSmash.uid;

  const shulkShield = hasCard('shulk_shield');
  if (shulkShield && !ai.shulkPendingShield) return shulkShield.uid;

  const shulkJump = hasCard('shulk_jump');
  if (shulkJump && !ai.shulkPendingFreeSwap && (state.format === '1v1' || allies.length === 2)) {
    return shulkJump.uid;
  }

  const shulkSlash = hasCard('shulk_monado_slash');
  if (shulkSlash) return shulkSlash.uid;

  // 12. Li AI priorities
  const liUlt = hasCard('li_azure_silver_blade');
  if (liUlt) return liUlt.uid;

  const liWaveStride = hasCard('li_wave_stride');
  if (liWaveStride && getWetStacks(ai) > 0) return liWaveStride.uid;

  const totalEnemyWet = getLivingTeamFighters(state, getEnemySide(ai.side)).reduce(
    (sum, e) => sum + getWetStacks(e),
    0
  );
  const liClearSpring = hasCard('li_clear_spring');
  if (liClearSpring && totalEnemyWet >= 2 && liWaveStride) return liClearSpring.uid;

  const liWaterSleeve = hasCard('li_water_sleeve');
  if (liWaterSleeve && (ai.hp < ai.maxHp * 0.7 || (totalEnemyWet >= 3 && ai.liWaterShieldCharges === 0))) {
    return liWaterSleeve.uid;
  }

  const liSpringFlash = hasCard('li_spring_flash');
  if (liSpringFlash) return liSpringFlash.uid;

  const liWaterfall = hasCard('li_waterfall_slash');
  if (liWaterfall) return liWaterfall.uid;

  if (liClearSpring && totalEnemyWet > 0) return liClearSpring.uid;
  if (liWaterSleeve) return liWaterSleeve.uid;

  // 13. Karma AI priorities
  if (ai.charId === 'karma') {
    const ally = getKarmaTeammate(state, fighterId);
    const descent = hasCard('karma_evil_god_descent');
    if (descent) return descent.uid;
    const bloodDebt = hasCard('karma_blood_debt');
    if (bloodDebt && ally.lastCardDamageTaken > 0) return bloodDebt.uid;
    const curseRitual = hasCard('karma_curse_ritual');
    if (curseRitual && ally.hp < ally.maxHp * 0.72) return curseRitual.uid;
    const ominousBones = hasCard('karma_ominous_bones');
    if (ominousBones && ally.karmaBoneArmor === 0) return ominousBones.uid;
    const eyeForEye = hasCard('karma_eye_for_eye');
    if (eyeForEye && ai.karmaEyeForEyeCharges === 0) return eyeForEye.uid;
    if (ominousBones) return ominousBones.uid;
    if (eyeForEye) return eyeForEye.uid;
    if (curseRitual) return curseRitual.uid;
    if (bloodDebt) return bloodDebt.uid;
  }

  // 14. Manas AI priorities
  if (ai.charId === 'manas') {
    const mostInjuredAlly =
      [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? ai;
    const breeze = hasCard('manas_forest_breeze');
    if (breeze) return breeze.uid;
    const fallenLeaves = hasCard('manas_fallen_leaves');
    if (
      fallenLeaves &&
      mostInjuredAlly.hp < mostInjuredAlly.maxHp * 0.8 &&
      !mostInjuredAlly.timedModifiers.some((m) => m.type === 'heal_boost')
    ) {
      return fallenLeaves.uid;
    }
    const whiteBlossom = hasCard('manas_white_blossom');
    if (whiteBlossom) {
      if (isRainClimate(state.climate) && mostInjuredAlly.hp < mostInjuredAlly.maxHp * 0.75) {
        return whiteBlossom.uid;
      }
      if (
        !isRainClimate(state.climate) &&
        allies.some((a) => !a.timedModifiers.some((m) => m.type === 'manas_vitality'))
      ) {
        return whiteBlossom.uid;
      }
    }
    const forestGuide = hasCard('manas_forest_guide');
    if (forestGuide && mostInjuredAlly.hp < mostInjuredAlly.maxHp * 0.72) return forestGuide.uid;
    const seedOfHope = hasCard('manas_seed_of_hope');
    if (seedOfHope && allies.some((a) => !hasDebuffImmunity(a))) return seedOfHope.uid;
    const alongStream = hasCard('manas_along_stream');
    if (alongStream) return alongStream.uid;
    if (forestGuide) return forestGuide.uid;
    if (whiteBlossom) return whiteBlossom.uid;
    if (fallenLeaves) return fallenLeaves.uid;
    if (seedOfHope) return seedOfHope.uid;
  }

  // 15. Lushadela AI priorities
  if (ai.charId === 'lushadela') {
    const prayer = hasCard('lus_moon_prayer');
    const silverOmen = hasCard('lus_silver_omen');
    const moonOffering = hasCard('lus_moon_offering');
    const gazeFate = hasCard('lus_gaze_fate');
    const gentleLight = hasCard('lus_gentle_light');
    const moonEmerges = hasCard('lus_moon_emerges');

    if (prayer && !ai.lushadelaPrayerActive) return prayer.uid;
    if (
      moonEmerges &&
      ((isDayClimate(state.climate) && allies.some((a) => a.charId === 'karma' || a.charId === 'endarat')) ||
        (isNightClimate(state.climate) && !isFullMoon(state.climate) && allies.some((a) => a.charId === 'akatsuki' || a.charId === 'sotetsu')))
    ) {
      return moonEmerges.uid;
    }
    if (silverOmen && ai.lushadelaMoonBoostCount > 0) return silverOmen.uid;
    if (gazeFate && ai.hand.filter((c) => c.defId === 'lus_silver_omen').length === 0) {
      return gazeFate.uid;
    }
    if (gentleLight && ai.hand.filter((c) => c.defId === 'lus_moon_offering').length >= 2) {
      return gentleLight.uid;
    }
    if (moonOffering && (silverOmen || ai.lushadelaMoonBoostCount === 0)) return moonOffering.uid;
    if (silverOmen) return silverOmen.uid;
    if (moonEmerges && isDayClimate(state.climate)) return moonEmerges.uid;
    if (gentleLight) return gentleLight.uid;
    if (gazeFate) return gazeFate.uid;
    if (moonOffering) return moonOffering.uid;
  }

  // 16. Ailan AI priorities
  if (ai.charId === 'ailan') {
    const hasTeammate = getLivingTeamFighters(state, ai.side).some((f) => f.id !== fighterId);
    const enemyTargets = getTargetableTeamFighters(state, getEnemySide(ai.side));
    const deathPrice = hasCard('ailan_death_price');
    const styxCrossing = hasCard('ailan_styx_crossing');
    const reincarnation = hasCard('ailan_reincarnation');
    const ironCoffin = hasCard('ailan_iron_coffin');
    const revivalSeal = hasCard('ailan_revival_seal');
    const daylilyRealm = hasCard('ailan_daylily_realm');

    if (daylilyRealm && !ai.ailanDaylilyPrimed && hasTeammate && ai.ailanRevivesRemaining > 0) {
      return daylilyRealm.uid;
    }
    if (reincarnation && !ai.ailanNextReviveReincarnation) return reincarnation.uid;
    if (ironCoffin && !ai.ailanNextReviveCoffin && hasTeammate && ai.ailanRevivesRemaining > 0) {
      return ironCoffin.uid;
    }
    if (
      revivalSeal &&
      ai.ailanDeathErosionStacks >= 4 &&
      ai.ailanRevivesRemaining <= 4
    ) {
      return revivalSeal.uid;
    }
    if (styxCrossing && enemyTargets.length > 0 && (hasTeammate && ai.ailanRevivesRemaining > 0)) {
      return styxCrossing.uid;
    }
    if (deathPrice && (ai.hp > Math.round(ai.maxHp / 2) || (hasTeammate && ai.ailanRevivesRemaining > 0))) {
      return deathPrice.uid;
    }
    if (styxCrossing && enemyTargets.length > 0 && ai.hp <= 80) return styxCrossing.uid;
    if (revivalSeal && ai.ailanDeathErosionStacks >= 2) return revivalSeal.uid;
    if (reincarnation) return reincarnation.uid;
    if (ironCoffin) return ironCoffin.uid;
    if (daylilyRealm) return daylilyRealm.uid;
    if (deathPrice) return deathPrice.uid;
  }

  // 17. Celesa AI priorities
  if (ai.charId === 'celesa') {
    const beaconFire = hasCard('celesa_beacon_fire');
    const legionStrike = hasCard('celesa_legion_strike');
    const tacticsRally = hasCard('celesa_tactics_rally');
    const emergencyRepair = hasCard('celesa_emergency_repair');
    const coverRetreat = hasCard('celesa_cover_retreat');
    const livingSummons = getOwnerLivingSummons(state, fighterId);
    const injuredSummon = livingSummons.some((s) => s.hp <= s.maxHp * 0.65);
    const canLegionAct = canCelesaLegionStrikeAct(state, fighterId, ai.celesaTacticsStacks);

    if (beaconFire) return beaconFire.uid;
    if (emergencyRepair && ai.celesaTacticsStacks >= 2 && injuredSummon) return emergencyRepair.uid;
    if (legionStrike && ai.celesaTacticsStacks >= 7 && canLegionAct) return legionStrike.uid;
    if (tacticsRally && ai.celesaTacticsStacks < 8 && (ai.celesaTacticsStacks < 5 || !legionStrike)) {
      return tacticsRally.uid;
    }
    if (legionStrike && canLegionAct) {
      return legionStrike.uid;
    }
    if (tacticsRally && ai.celesaTacticsStacks < 10) return tacticsRally.uid;
    if (coverRetreat && livingSummons.length >= 2 && ai.celesaRetreatDrCharges === 0 && ai.hp <= ai.maxHp * 0.6) {
      return coverRetreat.uid;
    }
    if (tacticsRally) return tacticsRally.uid;
    if (emergencyRepair && ai.celesaTacticsStacks >= 2 && livingSummons.length > 0) return emergencyRepair.uid;
    if (coverRetreat && livingSummons.length > 0) return coverRetreat.uid;
  }

  // 18. Ine AI priorities
  if (ai.charId === 'ine') {
    const opening = hasCard('ine_opening');
    const thrust = hasCard('ine_thrust');
    const uppercut = hasCard('ine_uppercut');
    const starbreaker = hasCard('ine_starbreaker');

    if (starbreaker && (ai.ineMeteorRounds ?? 0) > 0) return starbreaker.uid;
    if (uppercut && (ai.ineIntoArrayStacks ?? 0) > 0) return uppercut.uid;
    if (thrust && (ai.ineOpeningStacks ?? 0) > 0) return thrust.uid;
    if (opening) return opening.uid;
    if (thrust) return thrust.uid;
    if (uppercut) return uppercut.uid;
    if (starbreaker) return starbreaker.uid;
  }

  // 19. Luoluowei AI priorities
  if (ai.charId === 'luoluowei') {
    const delusion = ai.hand.find((c) => !isCardBlockedByPyramid(c) && c.defId === 'luo_delusion');
    if (delusion) return delusion.uid;
    const playable = ai.hand.find((c) => !isCardBlockedByPyramid(c));
    return playable ? playable.uid : null;
  }

  // 20. Nitona AI priorities
  if (ai.charId === 'nitona') {
    const playable = ai.hand.filter((c) => !isCardBlockedByPyramid(c));
    if (playable.length === 0) return null;
    const pHas = (defId: string) => playable.find((c) => c.defId === defId);
    const sunBlessing = pHas('nit_sun_blessing');
    const entomb = pHas('nit_entomb');
    const sacredCoffin = pHas('nit_sacred_coffin');
    const triangleTomb = pHas('nit_triangle_tomb');
    const ghostBurial = pHas('nit_ghost_burial');
    const livingTeammates = allies.filter((a) => a.id !== fighterId && !a.isSummon);
    const teammateUnsealed =
      livingTeammates.length > 0
        ? livingTeammates[0].hand.filter((c) => !isCardPyramidSealed(c)).length
        : 0;

    if (sunBlessing && !ai.nitonaSunBlessingActive && !isRainClimate(state.climate)) {
      return sunBlessing.uid;
    }
    if (entomb && ai.hp <= 90) return entomb.uid;
    if (ghostBurial && ai.hp <= 75 && teammateUnsealed > 0) return ghostBurial.uid;
    if (sacredCoffin && !ai.nitonaNextTombDoubleDuration) return sacredCoffin.uid;
    if (
      triangleTomb &&
      ai.hp > 30 &&
      !opp.nitonaTombAppliedThisRound &&
      opp.hand.some((c) => !isCardPyramidSealed(c))
    ) {
      return triangleTomb.uid;
    }
    if (entomb) return entomb.uid;
    if (ghostBurial && teammateUnsealed > 0 && (ai.hp < 95 || livingTeammates[0]?.hp < livingTeammates[0]?.maxHp * 0.65)) return ghostBurial.uid;
    if (triangleTomb && ai.hp > 26) return triangleTomb.uid;
    if (sacredCoffin && (ai.hp <= 85 || !ai.nitonaNextTombDoubleDuration)) return sacredCoffin.uid;
    if (sunBlessing && !isRainClimate(state.climate)) return sunBlessing.uid;
    if (ghostBurial) return ghostBurial.uid;
    return playable[0].uid;
  }

  // 21. Daioshuke AI priorities
  if (ai.charId === 'daioshuke') {
    const playable = ai.hand.filter((c) => !isCardBlockedByPyramid(c));
    if (playable.length === 0) return null;
    const pHas = (defId: string) => playable.find((c) => c.defId === defId);
    const signalFlood = pHas('dai_signal_flood');
    if (signalFlood && (ai.daioshukeSignalFloodRounds ?? 0) === 0) return signalFlood.uid;
    const omniPart = pHas('dai_omni_part');
    const driveCore = pHas('dai_drive_core');
    const gearSlash = pHas('dai_gear_slash');
    const charge = pHas('dai_charge');
    if (driveCore && ai.hp <= ai.maxHp * 0.65) return driveCore.uid;
    if (omniPart && (ai.capacitorSlots?.length ?? 0) >= 1) return omniPart.uid;
    if (gearSlash) return gearSlash.uid;
    if (charge) return charge.uid;
    if (driveCore) return driveCore.uid;
    if (omniPart) return omniPart.uid;
    if (signalFlood) return signalFlood.uid;
    return playable[0].uid;
  }

  // 22. Vivian & Anastasia AI priorities
  if (ai.charId === 'vivian_anastasia') {
    const playable = ai.hand.filter((c) => isTwinCardPlayable(state, ai, c));
    if (playable.length === 0) return null;
    const pHas = (defId: string) => playable.find((c) => c.defId === defId);

    if (ai.twinMode === 'anastasia') {
      const hasNegTargets = getTargetableNegativeEnemyCombatants(state, getEnemySide(ai.side)).length > 0;
      const chaosTruth = pHas('va_chaos_truth');
      const otherworldSupport = pHas('va_otherworld_support');
      const heavenChaosRuin = pHas('va_heaven_chaos_ruin');
      const turbulentScout = pHas('va_turbulent_scout');
      const orderReturn = pHas('va_order_return');
      const vivHp = ai.vivianHp ?? 0;
      const anaHp = ai.anastasiaHp ?? 0;
      const bothSistersAlive = vivHp > 0 && anaHp > 0;
      const chaosEnergy = ai.vaChaosEnergy ?? 0;
      const injuredNegAlly = getTeamFighterIds(ai.side, state.format)
        .map((id) => getNegativeFighter(state, id))
        .find((neg) => neg && !neg.benched && !neg.isSummon && neg.hp > 0 && neg.hp <= neg.maxHp * 0.78);

      if (otherworldSupport && injuredNegAlly) {
        return otherworldSupport.uid;
      }
      if (bothSistersAlive && chaosTruth && ((anaHp > vivHp && vivHp < 320) || vivHp - anaHp >= 140)) {
        return chaosTruth.uid;
      }
      if (heavenChaosRuin && (chaosEnergy >= 2 || (turbulentScout && hasNegTargets))) {
        return heavenChaosRuin.uid;
      }
      if (hasNegTargets && turbulentScout) {
        return turbulentScout.uid;
      }
      if (heavenChaosRuin) {
        return heavenChaosRuin.uid;
      }
      if (orderReturn && vivHp > 0 && (anaHp <= 110 || !hasNegTargets || (ai.vaOrderEnergy ?? 0) >= 4)) {
        return orderReturn.uid;
      }
      if (bothSistersAlive && chaosTruth) return chaosTruth.uid;
      if (otherworldSupport) return otherworldSupport.uid;
      if (orderReturn && vivHp > 0) return orderReturn.uid;
      return playable[0].uid;
    }

    const originLaw = pHas('va_origin_law');
    const blessing = pHas('va_otherworld_blessing');
    const heavenEarth = pHas('va_heaven_earth');
    const chaosTransform = pHas('va_chaos_transform');
    const arrow = pHas('va_conservation_arrow');
    const vivHp = ai.vivianHp ?? 0;
    const anaHp = ai.anastasiaHp ?? 0;
    const orderEnergy = ai.vaOrderEnergy ?? 0;

    if (originLaw && ((vivHp <= 360 && orderEnergy >= 2) || vivHp <= 250)) return originLaw.uid;
    if (blessing && vivHp > 0 && vivHp <= 250 && anaHp >= 200 && (ai.vaAnastasiaGuardCharges ?? 0) === 0) {
      return blessing.uid;
    }
    if (heavenEarth && (ai.armor < 15 || !opp.timedModifiers.some((m) => m.label === '天圓地方減速'))) {
      return heavenEarth.uid;
    }
    if (
      chaosTransform &&
      anaHp > 120 &&
      ((ai.vaChaosEnergy ?? 0) >= 4 || anaHp > vivHp + 100 || opp.charId === 'nitona' || opp.armor >= 20)
    ) {
      return chaosTransform.uid;
    }
    if (arrow) return arrow.uid;
    if (originLaw && vivHp < 450) return originLaw.uid;
    if (heavenEarth) return heavenEarth.uid;
    if (blessing && vivHp > 0 && anaHp > 100) return blessing.uid;
    if (chaosTransform && anaHp > 0) return chaosTransform.uid;
    if (originLaw) return originLaw.uid;
    return playable[0].uid;
  }

  // 23. Author AI priorities
  if (ai.charId === 'author') {
    const playable = ai.hand.filter((c) => !isCardBlockedByPyramid(c));
    if (playable.length === 0) return null;
    const rockingHorse = playable.find((c) => c.defId === 'author_rocking_horse');
    const smile = playable.find((c) => c.defId === 'author_smile');
    const laugh = playable.find((c) => c.defId === 'author_laugh');
    const mood = ai.authorMood ?? 0;
    if (rockingHorse && mood >= 86) return rockingHorse.uid;
    if (mood >= 96 && smile) return smile.uid;
    if (rockingHorse) return rockingHorse.uid;
    if (laugh) return laugh.uid;
    if (smile) return smile.uid;
    return playable[0].uid;
  }

  const playableHand = ai.hand.filter((c) => !isCardBlockedByPyramid(c));
  if (playableHand.length === 0) return null;

  const hasTargetableEnemy = getTargetableEnemyCombatants(state, getEnemySide(ai.side)).length > 0;
  // Avoid playing White Shadow, Fall, Shiniten, Edge Release, or 0-damage Fire blindly if other cards exist
  const nonPassive = playableHand.find(
    (c) =>
      c.defId !== 'idy_white_shadow' &&
      c.defId !== 'end_fall' &&
      c.defId !== 'aki_shiniten' &&
      c.defId !== 'aki_edge_release' &&
      !(c.defId === 'cal_fire' && (ai.eagleEyeStacks === 0 || ai.rapidFireStacks === 0)) &&
      !(c.defId === 'li_wave_stride' && getWetStacks(ai) === 0) &&
      !(c.defId === 'ailan_revival_seal' && ai.ailanDeathErosionStacks < 2) &&
      !(c.defId === 'celesa_cover_retreat' && getOwnerLivingSummons(state, fighterId).length === 0) &&
      !(c.defId === 'celesa_emergency_repair' && (ai.celesaTacticsStacks < 2 || getOwnerLivingSummons(state, fighterId).length === 0)) &&
      !(c.defId === 'celesa_legion_strike' && !canCelesaLegionStrikeAct(state, fighterId, ai.celesaTacticsStacks)) &&
      !(!hasTargetableEnemy && isEnemyTargetingCardDef(c.defId))
  );
  return (nonPassive ?? playableHand[0]).uid;
}

/**
 * Picks optimal number of teammate cards for AI Nitona to seal with「幽魂陪葬」.
 */
export function pickAiNitonaBurialCount(state: BattleState, fighterId: CombatantId): number {
  const ai = getFighter(state, fighterId);
  if (!ai || ai.isSummon || ai.charId !== 'nitona') return 0;
  const teammate = getTargetableTeamFighters(state, ai.side).find(
    (f) => f.id !== fighterId && !f.isSummon
  );
  if (!teammate) return 0;
  const unsealedCount = teammate.hand.filter((c) => !isCardPyramidSealed(c)).length;
  if (unsealedCount === 0) return 0;
  const missingEnergy = Math.max(0, ai.maxHp - ai.hp);
  const mateMissingRatio = teammate.maxHp > 0 ? (teammate.maxHp - teammate.hp) / teammate.maxHp : 0;
  if (missingEnergy <= 0 && mateMissingRatio < 0.35) return 0;
  const neededForHeal = Math.max(
    missingEnergy > 0 ? Math.ceil(missingEnergy / 10) : 0,
    mateMissingRatio >= 0.45 ? 2 : mateMissingRatio >= 0.35 ? 1 : 0
  );
  const capped = Math.min(unsealedCount, neededForHeal);
  // Avoid sealing teammate's last unsealed card unless Nitona is low on日光能量 or teammate is critically hurt
  if (unsealedCount > 1 && ai.hp > 40 && mateMissingRatio < 0.6 && capped >= unsealedCount) {
    return unsealedCount - 1;
  }
  return capped;
}

/**
 * Picks up to 2 dead-combo cards for AI Ine to discard and cycle via「看破」,
 * or unplayable/dead cards for AI Vivian & Anastasia when a sister is fallen or no targets exist.
 */
export function pickAiDiscardUids(state: BattleState, fighterId: CombatantId): string[] | null {
  if (!canDiscardCards(state, fighterId)) return null;
  const ai = getFighter(state, fighterId);
  if (!ai || ai.isSummon || ai.hand.length === 0) return null;

  if (ai.charId === 'vivian_anastasia') {
    if (ai.hand.some((c) => isTwinCardPlayable(state, ai, c))) return null;
    const discardable = ai.hand.filter((c) => !isCardPyramidSealed(c));
    if (discardable.length === 0) return null;
    const deadSisterCard = discardable.find((c) => isTwinDeadSisterUnusableCard(ai, c.defId));
    if (deadSisterCard) return [deadSisterCard.uid];
    const enemyTargets = isAnastasiaFrontMode(ai)
      ? getTargetableNegativeEnemyCombatants(state, getEnemySide(ai.side))
      : getTargetableEnemyCombatants(state, getEnemySide(ai.side));
    if (enemyTargets.length === 0 && canPassTurn(state, fighterId)) {
      return null;
    }
    return [discardable[0].uid];
  }

  if (ai.charId !== 'ine') return null;

  const hasMeteor = (ai.ineMeteorRounds ?? 0) > 0;
  const hasIntoArray = (ai.ineIntoArrayStacks ?? 0) > 0;
  const hasOpening = (ai.ineOpeningStacks ?? 0) > 0;

  // If next combo step is already playable (and unblocked) in hand, play instead of discarding
  if (hasMeteor && ai.hand.some((c) => !isCardBlockedByPyramid(c) && c.defId === 'ine_starbreaker')) return null;
  if (hasIntoArray && ai.hand.some((c) => !isCardBlockedByPyramid(c) && c.defId === 'ine_uppercut')) return null;
  if (hasOpening && ai.hand.some((c) => !isCardBlockedByPyramid(c) && c.defId === 'ine_thrust')) return null;
  if (ai.hand.some((c) => !isCardBlockedByPyramid(c) && c.defId === 'ine_opening')) return null;

  // No playable combo starter/continuation: discard unsealed unprimed starbreaker/uppercut/excess thrust to dig for 起手式
  const discardable = ai.hand.filter((c) => !isCardPyramidSealed(c));
  if (discardable.length === 0) return null;
  const deadCards = [...discardable].sort((a, b) => {
    const score = (defId: string) =>
      defId === 'ine_starbreaker' ? 3 : defId === 'ine_uppercut' ? 2 : 1;
    return score(b.defId) - score(a.defId);
  });
  const count = discardable.length >= 2 ? 2 : 1;
  return deadCards.slice(0, count).map((c) => c.uid);
}

export function submitAilanImprison(
  currentState: BattleState,
  ailanId: FighterId,
  targetId: FighterId
): PlayCardOutcome {
  if (
    currentState.winner ||
    currentState.ailanImprisonPendingQueue.length === 0 ||
    currentState.ailanImprisonPendingQueue[0] !== ailanId
  ) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const ailan = getFighter(currentState, ailanId);
  const livingEnemies = ailan ? getTargetableTeamFighters(currentState, getEnemySide(ailan.side)) : [];
  if (!ailan || ailan.charId !== 'ailan' || livingEnemies.length === 0) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const target = getFighter(currentState, targetId);
  if (!target || !isFighterTargetable(target) || target.side === ailan.side) {
    return { nextState: currentState, effects: [], soundHint: 'buff', audioEvents: [] };
  }

  const state = cloneBattleState(currentState);
  const aliveBefore = captureAliveSnapshot(state);
  state.turnSequence += 1;
  state.ailanImprisonPendingQueue.shift();

  const effects: FloatingEffect[] = [];
  const soundFlags = { parry: false, heavy: false, slash: false };
  const enemySide = getEnemySide(ailan.side);

  // 「日光蘭之境」發動時，為對方全體附加一層「死亡侵蝕」
  const erosionTargets = getTargetableTeamFighters(state, enemySide);
  for (const enemy of erosionTargets) {
    if (checkWinner(state)) break;
    applyDeathErosionToFighter(state, enemy.id, 1, '日光蘭之境', effects, soundFlags);
  }

  const postErosionTarget = getFighter(state, targetId);
  if (!checkWinner(state) && isFighterTargetable(postErosionTarget)) {
    const updatedTarget = recalculateStats(
      { ...postErosionTarget, imprisonedByAilanId: ailanId },
      state.climate
    );
    setFighter(state, targetId, updatedTarget);

    state.shulkVisionPendingQueue = state.shulkVisionPendingQueue.filter((id) => id !== targetId);
    state.karmaInterruptQueue = state.karmaInterruptQueue.filter((id) => id !== targetId);
    state.turnQueue = state.turnQueue.filter((id) => id !== targetId);
    if (state.interruptedTurnContext?.resumeFighterId === targetId) {
      state.interruptedTurnContext = {
        ...state.interruptedTurnContext,
        pendingEndTurn: true,
      };
    }

    effects.push({
      id: nextUid('fx'),
      fighterId: targetId,
      side: updatedTarget.side,
      text: '日光蘭禁錮 · 無法行動',
      tone: 'debuff',
    });
    addLog(
      state.logs,
      state.round,
      'action',
      `🌺 ${ailan.name} 發動【日光蘭之境】為對方全體附加 1 層「死亡侵蝕」，並將 ${updatedTarget.name}「禁錮」！在 ${ailan.name} 復活前，${updatedTarget.name} 將無法行動與被選為目標！`,
      ailan.side,
      ailanId
    );
  } else {
    addLog(
      state.logs,
      state.round,
      'action',
      `🌺 ${ailan.name} 發動【日光蘭之境】為對方全體附加 1 層「死亡侵蝕」！`,
      ailan.side,
      ailanId
    );
  }

  syncSelectedTargets(state);

  const finalWinner = checkWinner(state);
  if (finalWinner && !state.winner) {
    state.winner = finalWinner;
  }

  if (!state.winner) {
    const activeNow = getFighter(state, state.activeFighterId);
    if (state.activeFighterId === targetId || !isFighterTargetable(activeNow)) {
      advanceTurnToNextLivingFighter(state, state.activeFighterId, effects);
    } else if (
      activeNow &&
      activeNow.charId !== 'karma' &&
      !state.interruptedTurnContext &&
      state.actionsRemaining === state.actionsTotalThisTurn
    ) {
      const updatedQuota = getEffectiveTurnActionCount(
        state,
        activeNow.id,
        state.selectedTargetByTeam[activeNow.side]
      );
      state.actionsRemaining = updatedQuota;
      state.actionsTotalThisTurn = updatedQuota;
    }
  }

  const audioEvents = appendEndAudioEvents(state, aliveBefore, [
    makeAudioEvent('status_debuff'),
  ]);

  return {
    nextState: state,
    effects,
    soundHint: state.winner ? 'ko' : soundFlags.heavy ? 'heavySlash' : 'buff',
    audioEvents,
  };
}

export function pickAiAilanImprisonTarget(
  state: BattleState,
  ailanId: FighterId
): FighterId {
  const ailan = getFighter(state, ailanId);
  const livingEnemies = getTargetableTeamFighters(state, getEnemySide(ailan.side));
  if (livingEnemies.length === 0) return getTeamFighterIds(getEnemySide(ailan.side), state.format)[0];
  const prioritized = [...livingEnemies].sort((a, b) => {
    const aNonKarma = a.charId === 'karma' ? 0 : 1;
    const bNonKarma = b.charId === 'karma' ? 0 : 1;
    if (bNonKarma !== aNonKarma) return bNonKarma - aNonKarma;
    if (b.speed !== a.speed) return b.speed - a.speed;
    return b.hp - a.hp;
  });
  return prioritized[0].id as FighterId;
}

export function pickAiShulkVision(
  state: BattleState,
  shulkId: FighterId
): { targetId: FighterId; visionType: ShulkVisionType } {
  const shulk = getFighter(state, shulkId);
  const livingEnemies = getTargetableTeamFighters(state, getEnemySide(shulk.side));
  const target =
    livingEnemies.find((e) => e.slot === 0) ??
    livingEnemies[0] ??
    getFighter(state, getTeamFighterIds(getEnemySide(shulk.side), state.format)[0]);
  const allowed = getAllowedShulkVisionTypes(shulk);

  if (
    allowed.includes('heal') &&
    target.hp < target.maxHp * 0.7 &&
    (target.charId === 'idiyas' ||
      target.charId === 'calaway' ||
      target.charId === 'yuyuchen' ||
      target.charId === 'li' ||
      target.charId === 'manas')
  ) {
    return { targetId: target.id as FighterId, visionType: 'heal' };
  }
  if (
    allowed.includes('speed') &&
    (target.charId === 'kagetsuki' ||
      target.charId === 'endarat' ||
      target.charId === 'shulk' ||
      target.charId === 'li')
  ) {
    return { targetId: target.id as FighterId, visionType: 'speed' };
  }
  if (allowed.includes('attack')) {
    return { targetId: target.id as FighterId, visionType: 'attack' };
  }
  return { targetId: target.id as FighterId, visionType: allowed[0] };
}
