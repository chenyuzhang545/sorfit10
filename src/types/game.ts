export type CharacterId =
  | 'akatsuki'
  | 'sotetsu'
  | 'kagetsuki'
  | 'idiyas'
  | 'endarat'
  | 'calaway'
  | 'yuyuchen'
  | 'shulk'
  | 'li'
  | 'karma'
  | 'manas'
  | 'lushadela'
  | 'ailan'
  | 'celesa'
  | 'ine'
  | 'luoluowei'
  | 'nitona'
  | 'daioshuke'
  | 'vivian_anastasia'
  | 'author';

export type CapacitorSymbol = '#' | '*' | '&' | '!';
export type CapacitorChoice = 'effect' | 'slot';

export type LuoGuessDefId = 'luo_grope' | 'luo_point' | 'luo_clear_mirror';

export type PlayerSide = 'left' | 'right';

export type FighterId = 'left_0' | 'left_1' | 'right_0' | 'right_1';

export type SummonKind = 'turret' | 'tank' | 'ultimate_weapon';

export type SummonId = `summon_${string}`;

export type CombatantId = FighterId | SummonId;

export const ALL_FIGHTER_IDS: FighterId[] = ['left_0', 'left_1', 'right_0', 'right_1'];

export type BattleFormat = '1v1' | '2v2';

export type GameDifficulty = 'normal' | 'simple';

export type GamePhase = 'TITLE' | 'SELECT' | 'ADVENTURE' | 'BATTLE' | 'GAME_OVER';

export type CardCategory = 'attack' | 'defense' | 'buff' | 'ultimate';

export type CardColorTheme = 'sky' | 'teal' | 'yellow' | 'purple' | 'red';

export type ShulkVisionType = 'attack' | 'heal' | 'speed';

export interface ShulkVisionEntry {
  shulkId: FighterId;
  targetId: FighterId;
  visionType: ShulkVisionType;
  /** Remaining rounds this vision stays active (attack: 2 rounds, heal/speed: 1 round) */
  roundsRemaining: number;
  /** True once this vision has already triggered in the current round (max 1 trigger per round) */
  triggeredThisRound?: boolean;
}

export type FighterStance = 'shinai' | 'edge' | 'knight' | 'hell';

export type CharacterClass = '戰士' | '坦克' | '輔助' | '刺客';

export interface CardDefinition {
  id: string;
  name: string;
  category: CardCategory;
  count: number;
  summary: string;
  description: string;
  /** Number-free concise description used when player selects 簡略牌面敘述 */
  briefDescription?: string;
  /** Optional tag like 無視護甲 / 再動 / 反彈 */
  traitLabel?: string;
  /** Optional card color theme (e.g. Roencest Origin Arts) */
  colorTheme?: CardColorTheme;
  /** Daioshuke capacitor symbol displayed in top-left corner (#, *, &, !) */
  capacitorSymbol?: CapacitorSymbol;
}

export interface CardInstance {
  uid: string;
  defId: string;
  name: string;
  category: CardCategory;
  summary: string;
  description: string;
  briefDescription?: string;
  traitLabel?: string;
  colorTheme?: CardColorTheme;
  /** Daioshuke capacitor symbol displayed in top-left corner (#, *, &, !) */
  capacitorSymbol?: CapacitorSymbol;
  /** Nitona pyramid seal: > 0 means sealed inside pyramid for this many rounds (1 = current round; 2 = current + next round) */
  pyramidSealedRounds?: number;
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  title: string;
  epithet: string;
  /** Character combat class: 戰士 / 坦克 / 輔助 / 刺客 */
  characterClass: CharacterClass;
  /** Short intro shown beneath character name in character select */
  selectIntro: string;
  /** Concise battle-start duel introduction shown in pre-match confirmation overlay */
  battleIntro: string;
  featured?: boolean;
  portraitUrl: string;
  accentColor: string;
  maxHp: number;
  baseSpeed: number;
  baseAtk: number;
  baseArmor: number;
  passiveName: string;
  passiveDescription: string;
  /** Concise role label for character select (e.g. 高速反擊 / 重甲續戰) */
  roleTag?: string;
  /** Concise 1-line passive summary for character select */
  shortPassive?: string;
  /** Ultra-brief signature combat rhythm line for character select */
  keyMechanic?: string;
  /** Character lore / background story shown in Character Gallery */
  backstory?: string;
  deckSpec: CardDefinition[];
}

export interface BladeRecord {
  id: string;
  roundsRemaining: number;
  recordedHits: number[];
  maxHits: number;
}

export interface TenkoRecord {
  id: string;
  hitsRemaining: number;
  totalDamage: number;
}

export interface PendingFollowUp {
  id: string;
  attackerId: CombatantId;
  damage: number;
  label: string;
}

export interface TimedModifier {
  id: string;
  label: string;
  type:
    | 'armor'
    | 'speed_buff'
    | 'speed_debuff'
    | 'damage_reduction'
    | 'heal_reduction'
    | 'maneuver'
    | 'demon_grasp'
    | 'claim_life'
    | 'atk_pct_buff'
    | 'atk_buff'
    | 'wet'
    | 'li_heal_boost'
    | 'karma_descent'
    | 'manas_vitality'
    | 'heal_boost'
    | 'debuff_immunity'
    | 'manas_breeze'
    | 'barrier'
    | 'daioshuke_reflect'
    | 'daioshuke_play_heal'
    | 'daioshuke_double_atk';
  amount: number;
  roundsRemaining: number;
  /** Optional caster ID for attributed debuffs like 惡魔之握 */
  sourceId?: CombatantId;
}

export interface PendingSpeedBuff {
  label: string;
  amount: number;
}

export interface PlayerState {
  id: CombatantId;
  slot: 0 | 1;
  side: PlayerSide;
  charId: CharacterId;
  benched?: boolean;
  stance?: FighterStance;
  name: string;
  title: string;
  portraitUrl: string;
  accentColor: string;
  hp: number;
  maxHp: number;
  atk: number;
  baseAtk: number;
  speed: number;
  baseSpeed: number;
  /** Speed buffs queued to activate at the start of next round (last 2 rounds) */
  pendingSpeedBuffs: PendingSpeedBuff[];
  /** Current effective armor */
  armor: number;
  /** True if Sotetsu cleared all armor this round via 泰山壓頂 (restored next round) */
  baseArmorClearedThisRound: boolean;
  /** Sotetsu「重鎧」: remainder of lost armor points modulo 2 */
  sotetsuArmorLostRemainder: number;
  /** Sotetsu「百戰盔甲」: total HP healed in the current round to deal next round */
  sotetsuHealRecorded: number;
  /** Next incoming hit halved (from 剛盾撞擊) */
  halfDamageShieldStacks: number;
  /** Number of 居合閃 parries active */
  iaiParryStacks: number;
  /** Number of 威合 stacks active for next 拔刀斬 */
  weigoStacks: number;
  /** Guaranteed dodge charges (from 霧隱) */
  dodgeStacks: number;
  /** Whether 影月's once-per-round first-hit dodge has been checked this round */
  shadowPassiveUsedThisRound: boolean;
  /** Active 刃閃無涯 recorders */
  bladeRecords: BladeRecord[];
  /** Active 天合 recorders (records up to 2 圓月斬 hits for next 逐烈閃) */
  tenkoRecords: TenkoRecord[];
  /** Pending follow-up hits that trigger after this player plays their next card (e.g. 逐烈閃) */
  pendingFollowUps: PendingFollowUp[];
  /** Endarat「行軍」stacks: next damage dealt grants +3 speed for 2 rounds */
  marchStacks: number;
  /** Calaway「鷹眼」stacks */
  eagleEyeStacks: number;
  /** Calaway「連射」stacks (from 填彈 / 生死交關 / 好運) */
  rapidFireStacks: number;
  /** Yuyuchen「輪轉時空」stacks (undispellable, +1 speed and +2% DR each) */
  timeRotationStacks: number;
  /** Yuyuchen「從長計議」: any card played later this round is guaranteed in next round's hand */
  rememberPlayedCardsThisRound: boolean;
  /** Card UIDs played after「從長計議」in the current round */
  rememberedCardUids: string[];
  /** Roencest「本源窺探」: attribute selected in the previous selection (cannot repeat consecutively) */
  lastVisionType: ShulkVisionType | null;
  /** Roencest「突」: pending & active next-round 2x speed */
  shulkPendingDoubleSpeed: boolean;
  shulkDoubleSpeedActive: boolean;
  /** Roencest「襲」: pending & active next-round free position swap (+ 1v1 dodge charges) */
  shulkPendingFreeSwap: boolean;
  shulkFreeSwapActive: boolean;
  /** Roencest「襲」(1v1): remaining attacks next round with 3/10 dodge chance */
  shulkJumpDodgeCharges: number;
  /** Roencest「襲」: next 2 cards targeting enemy deputy deal +20% damage */
  shulkJumpDeputyCharges: number;
  /** Roencest「守」: pending & active 3 hits of -65% damage reduction */
  shulkPendingShield: boolean;
  shulkShieldCharges: number;
  /** Roencest「殺」: pending & active +35% damage on 制裁 */
  shulkPendingSlashBoost: boolean;
  shulkSlashBoostActive: boolean;
  /** Roencest「鎮」: pending & active up to 1 stun per round on 制裁 hits */
  shulkPendingStun: boolean;
  shulkStunCharges: number;
  /** Card UIDs played this round that are guaranteed NOT to appear in next round's hand (Roencest Arts) */
  excludedNextRoundCardUids: string[];
  /** Li「水袖藏刀」: remaining incoming hits reduced by 40% */
  liWaterShieldCharges: number;
  /** Universal mechanic: +2 speed after discarding a card (non-stacking, clears after next card play) */
  discardSpeedBoostActive: boolean;
  /** Number of upcoming play opportunities skipped due to stun (e.g. Shulk「擊」) */
  stunSkipActions: number;
  /** Last total damage taken from an opponent's card play (for Karma「血債血償」) */
  lastCardDamageTaken: number;
  /** Karma「血債血償」: bonus flat damage added to this fighter's next direct attack */
  karmaBloodDebtBonus: number;
  /** Karma「以眼還眼」: charges to reflect next debuff inflicted on Karma or teammate onto random enemy */
  karmaEyeForEyeCharges: number;
  /** Karma「詛咒儀式」: permanent incoming damage multiplier stacks (+15/1000 per stack) */
  karmaCurseVulnStacks: number;
  /** Karma「不祥遺骨」: bonus armor lasting until next direct attack hit */
  karmaBoneArmor: number;
  /** Karma「不祥遺骨」: +9/100 ATK stacks lasting until teammate's next card play */
  karmaBoneAtkStacks: number;
  /** Karma「不祥遺骨」: accumulated climate-scaled ATK % bonus lasting until teammate's next card play */
  karmaBoneAtkPct: number;
  /** Karma curse: opponent who attacked Karma deals -2/10 damage on next attack */
  karmaAttackCurseActive: boolean;
  /** Karma「惡神降臨」: remaining play opportunities during which 惡神降臨 cannot appear in hand */
  karmaDescentLockPlays: number;
  /** Karma「惡神指引」: guard so death blessing triggers only once */
  karmaDeathTriggered: boolean;
  /** Manas「森隱命息」: remaining Rain climates needed before teammate revive is ready again (0 = ready) */
  manasReviveRainCooldown: number;
  /** Simple mode「森隱命息」: true once the once-per-game revive has been triggered */
  manasReviveUsed?: boolean;
  /** Manas「森命為引」: usage counter in 5-use decay cycle (0..4, resets to 0 after 5th use) */
  manasForestGuideUses: number;
  /** Manas「沿溪而行」: usage counter in 5-use decay cycle (0..4, resets to 0 after 5th use) */
  manasStreamUses: number;
  /** Manas「沿溪而行」: bonus armor granted to teammate lasting until Manas's next card play */
  manasStreamArmor: number;
  /** Lushadela「祭月奉神」: queued +4/5 boost stacks consumed on next「冷月長明」judgment */
  lushadelaMoonBoostCount: number;
  /** Lushadela「月神，吾向您祈求」: triggers「冷月長明」(4/5 - 1/5 scale) whenever any fighter plays a card this round */
  lushadelaPrayerActive: boolean;
  /** Ailan「死亡共鳴」: remaining revives (starts at 5; +1 every 3 Night-type climates) */
  ailanRevivesRemaining: number;
  /** Accumulated「死亡侵蝕」stacks (on Ailan: +3% DR cap 30%, +1 spd cap +5; on non-Ailan: 8 stacks = instant death) */
  ailanDeathErosionStacks: number;
  /** Ailan「死亡代償」teammate buff: +2.5% per Ailan erosion stack on next direct attack */
  ailanDeathPriceAtkBoostPct: number;
  /** Ailan pending revive countdown rounds (0 = not awaiting revive) */
  ailanPendingReviveRounds: number;
  /** True if Ailan's queued revive came from「鐵棺入墳」(applies 1「死亡侵蝕」to all enemies on revive) */
  ailanPendingCoffinAoE: boolean;
  /** True if Ailan's queued revive came from「輪迴再戰」(gains 2「死亡侵蝕」on revive instead of 1) */
  ailanPendingReincarnation: boolean;
  /** Primed「輪迴再戰」for Ailan's next revive */
  ailanNextReviveReincarnation: boolean;
  /** Primed「鐵棺入墳」for Ailan's next revive */
  ailanNextReviveCoffin: boolean;
  /** Primed「日光蘭之境」: on Ailan's next death, imprison 1 living enemy until Ailan revives */
  ailanDaylilyPrimed: boolean;
  /** Counter of Night-type climate rounds elapsed while Ailan is active (every 3 grants +1 revive) */
  ailanNightClimateCount: number;
  /** FighterId of the Ailan currently imprisoning this fighter (cannot act, be targeted, or trigger passives) */
  imprisonedByAilanId: FighterId | null;
  /** Celesa「兵權」: Tactics gauge (starts at 3, max 10; +4% ATK per stack; >=8 grants extra card play) */
  celesaTacticsStacks: number;
  /** Tracks whether Celesa already received her >=8 Tactics bonus action during the current turn */
  celesaBonusActionUsedThisTurn?: boolean;
  /** Celesa「掩護撤退」: remaining incoming hits reduced by 3/4 (75%) */
  celesaRetreatDrCharges: number;
  /** Ine「起手」stacks (persists until next card play, undispellable by opponents) */
  ineOpeningStacks: number;
  /** Ine「入陣」stacks (persists until next card play, undispellable by opponents) */
  ineIntoArrayStacks: number;
  /** Ine「流星」remaining rounds (lasts 2 rounds) */
  ineMeteorRounds: number;
  /** Ine「看破」: guards once-per-action-opportunity free discard trigger */
  ineFreeDiscardUsedThisAction: boolean;
  /** Ine「上挑」+「入陣」: 25% chance to make target fumble (fizzle) their next card play */
  nextPlayFumble: boolean;
  /** Luoluowei「妄想成真」: next N play opportunities force selected face-down card to match player's guess */
  luoDelusionCharges: number;
  /** Luoluowei「心如明鏡」: queues free 2v2 team swap for next round */
  luoFreeSwapPending: boolean;
  /** Luoluowei「心如明鏡」: free 2v2 team swap active during current round */
  luoFreeSwapActive: boolean;
  /** Luoluowei「心如明鏡」: next right guess yields 2x effect (non-stackable; cleared immediately on wrong guess) */
  luoDoubleGuessNext: boolean;
  /** Luoluowei「盲人指物」: remaining direct attack plays from this fighter that deal 1/2 damage */
  luoNextDmgHalvedStacks: number;
  /** Luoluowei「盲人指物」: remaining rounds (2 rounds max) for each halved-damage stack */
  luoDmgHalvedTimers?: number[];
  /** Luoluowei「心盲妄想」: guards once-per-action-opportunity free discard trigger (legacy flag) */
  luoFreeDiscardUsedThisAction: boolean;
  /** Luoluowei: when true, next blind guess eliminates 1 incorrect option */
  luoEliminateWrongNext: boolean;
  /** Pre-rolled wrong guess option to eliminate per face-down card UID when luoEliminateWrongNext is true */
  luoEliminatedGuessByCardUid: Record<string, LuoGuessDefId>;
  /** Nitona「聖棺審判」: next「三角陵墓」doubles seal duration to 2 rounds */
  nitonaNextTombDoubleDuration?: boolean;
  /** Nitona「太陽庇佑」: whenever any fighter plays a card this round, Nitona restores 2% Sunlight Energy */
  nitonaSunBlessingActive?: boolean;
  /** Nitona「三角陵墓」non-stacking guard: true once this fighter was targeted by「三角陵墓」in the current round */
  nitonaTombAppliedThisRound?: boolean;
  /** Daioshuke「機械授軀」: 3 left-to-right capacitor slots */
  capacitorSlots: CapacitorSymbol[];
  /** Daioshuke「#**」: next turn grants +1 extra card play */
  daioshukeExtraPlayNext?: boolean;
  /** True while the current turn is enjoying Daioshuke's consumed #** +1 card play */
  daioshukeBonusActionActiveThisTurn?: boolean;
  /** Daioshuke「＆＊＃」: queues unlimited free 2v2 team swaps for next round */
  daioshukeFreeSwapPending?: boolean;
  /** Daioshuke「＆＊＃」: unlimited free 2v2 team swap active during current round */
  daioshukeFreeSwapActive?: boolean;
  /** Daioshuke「洪流」remaining rounds (applies all capacitor symbol effects) */
  daioshukeSignalFloodRounds?: number;
  /** Prevents double-granting Flood's +1 action in the same turn */
  daioshukeFloodBonusUsedThisTurn?: boolean;
  /** Vivian & Anastasia active front sister ('vivian' = Order 45 ATK, 'anastasia' = Chaos 55 ATK) */
  twinMode?: 'vivian' | 'anastasia';
  /** Individual HP pools for Vivian (max 450) and Anastasia (max 450) */
  vivianHp?: number;
  anastasiaHp?: number;
  /** Vivian「異世庇佑」: remaining incoming damage instances shared between Vivian and Anastasia */
  vaAnastasiaGuardCharges?: number;
  /** Vivian「異世庇佑」: remaining rounds before shared-damage guard expires (disappears after 2 rounds) */
  vaAnastasiaGuardRounds?: number;
  /** Anastasia「天紊地滅」: ATK boosts active only for Anastasia's next N card plays (cleared when switching to Vivian) */
  vaChaosAtkBuffs?: Array<{ amount: number; remainingPlays: number }>;
  /** Vivian & Anastasia「秩序能量」(0..10, gained by Anastasia playing cards, consumed by Vivian's 守恆之箭/本源律法) */
  vaOrderEnergy?: number;
  /** Vivian & Anastasia「渾沌能量」(0..10, gained by Vivian playing cards, consumed by Anastasia's 亂流斥候/天紊地滅) */
  vaChaosEnergy?: number;
  /** Saved hand & deck of the inactive twin sister so switching preserves deck state */
  twinInactiveHand?: CardInstance[];
  twinInactiveDeck?: CardInstance[];
  /** Battle round when the inactive sister's hand was stored (draws back up to 4 on new round) */
  twinInactiveRound?: number;
  /** Adventure stage bonus added to enemy ATK (persists across recalculations & twin forms) */
  adventureEnemyAtkBonus?: number;
  /** Author「作者說的算」: special "好心情" gauge (0..100%), reaching 100% wins the match immediately */
  authorMood?: number;
  /** True for mirrored combatants inside the Negative Battlefield */
  isNegativeMirror?: boolean;
  /** Summon metadata when this runtime entity is a summon unit */
  isSummon?: boolean;
  summonKind?: SummonKind;
  summonOwnerId?: FighterId;
  /** True when summoned during the current round and activates next round */
  summonPendingActivation?: boolean;
  /** Remaining active rounds before auto-expiry (null = never expires) */
  summonRoundsRemaining?: number | null;
  /** Debuffs */
  bleedStacks: number;
  poisonStacks: number;
  timedModifiers: TimedModifier[];
  /** Cards currently in hand (max 4 at round start) */
  hand: CardInstance[];
  /** Remaining cards in deck (top = index 0, played cards pushed to bottom) */
  deck: CardInstance[];
  /** Match statistics */
  stats: {
    cardsPlayed: number;
    totalDamageDealt: number;
    totalDamageBlocked: number;
    parriesTriggered: number;
    totalDamageTaken?: number;
    reflectDamageDealt?: number;
  };
}

export interface CombatLogEntry {
  id: string;
  round: number;
  actorId?: CombatantId;
  actorSide?: PlayerSide;
  type: 'action' | 'damage' | 'parry' | 'buff' | 'system' | 'ko';
  message: string;
}

export interface FloatingEffect {
  id: string;
  fighterId: CombatantId;
  side: PlayerSide;
  text: string;
  tone: 'damage' | 'trueDamage' | 'parry' | 'buff' | 'heal' | 'debuff' | 'speedUp' | 'speedDown';
}

export interface LastPlayedCardBanner {
  id: string;
  fighterId: CombatantId;
  side: PlayerSide;
  playerName: string;
  targetId?: CombatantId;
  targetName?: string;
  card: CardInstance;
}

export type ClimateDayPhase = 'day' | 'blazing_sun' | 'night' | 'eternal_night';
export type ClimateRainState = 'none' | 'rain' | 'storm';
export type ClimateMoonState = 'none' | 'full_moon' | 'moonless_night';

export interface SceneClimateState {
  dayPhase: ClimateDayPhase;
  rain: ClimateRainState;
  moon: ClimateMoonState;
  /** True from Round 15 onward (晝夜紊亂) */
  isChaos: boolean;
  /** True after Round 30 (第31回合起永久流星雨) */
  meteorShower?: boolean;
  /** Remaining rounds in the current day/night phase including the current round */
  phaseRoundsRemaining: number;
  /** Locked to Full Moon until the current Night-type climate phase ends (via「夜雲出月」) */
  fullMoonLockedUntilNightEnds?: boolean;
  /** Monotonic sequence counter bumped whenever climate changes */
  transitionSeq: number;
  /** Concise human-readable description of the latest climate state/change */
  lastTransitionSummary: string;
}

export type CombatActionAudioType =
  | 'battle_start'
  | 'attack_slash'
  | 'attack_heavy'
  | 'attack_pierce'
  | 'attack_gunshot'
  | 'attack_water'
  | 'attack_arcane'
  | 'defense_parry'
  | 'defense_guard'
  | 'defense_dodge'
  | 'buff_power'
  | 'buff_speed'
  | 'buff_heal'
  | 'ultimate'
  | 'status_debuff'
  | 'stance_switch'
  | 'discard'
  | 'ko'
  | 'victory';

export interface CombatAudioEvent {
  id: string;
  actionType: CombatActionAudioType;
  /** Random variant seed (0..3) generated by combat engine for randomized SFX */
  variantSeed: number;
}

export interface InterruptedTurnContext {
  resumeFighterId: CombatantId;
  resumeSide: PlayerSide;
  resumeActionsRemaining: number;
  resumeActionsTotalThisTurn: number;
  pendingRoundEnd: boolean;
  pendingEndTurn: boolean;
}

export interface BattleState {
  format: BattleFormat;
  difficulty?: GameDifficulty;
  round: number;
  activeFighterId: CombatantId;
  activeSide: PlayerSide;
  turnQueue: CombatantId[];
  actionsRemaining: number;
  actionsTotalThisTurn: number;
  fighters: Record<FighterId, PlayerState>;
  /** Active summoned units keyed by SummonId */
  summons: Record<string, PlayerState>;
  selectedTargetByTeam: Record<PlayerSide, CombatantId>;
  selectedAllyTargetByTeam: Record<PlayerSide, FighterId>;
  /** Negative Battlefield mirror (present while Vivian & Anastasia + living Anastasia is on field) */
  negativeFighters?: Record<FighterId, PlayerState> | null;
  negativeSummons?: Record<string, PlayerState>;
  selectedNegativeTargetByTeam?: Record<PlayerSide, CombatantId>;
  /** Current dynamic scene climate */
  climate: SceneClimateState;
  /** Roencest fighters awaiting round-start「本源窺探」selection (must resolve before acting) */
  shulkVisionPendingQueue: FighterId[];
  /** Active「本源窺探」curses for the current round */
  shulkActiveVisions: ShulkVisionEntry[];
  /** Ailan fighters awaiting「日光蘭之境」imprison target choice upon entering Death Resonance sleep */
  ailanImprisonPendingQueue: FighterId[];
  /** Consecutive moonless-night forced passes to prevent deadlock when all living fighters are blocked */
  moonlessPassCount: number;
  /** Queued Karma fighters triggered by「惡神指引」reactive counter-play */
  karmaInterruptQueue: FighterId[];
  /** Saved turn context to restore once all Karma reactive interrupts resolve */
  interruptedTurnContext: InterruptedTurnContext | null;
  /** Initial battle-start audio events emitted when match begins */
  openingAudioEvents?: CombatAudioEvent[];
  /** Optional adventure stage climate restrictions and probability overrides */
  climateProfile?: AdventureClimateProfile;
  /** Whether the 15-second turn action timer is enabled (defaults to true) */
  turnTimerEnabled?: boolean;
  /** Nitona「神封」: number of pending 8-card random pyramid seals to trigger at start of next round */
  nitonaPendingEntombTriggers?: number;
  logs: CombatLogEntry[];
  winner: PlayerSide | 'DRAW' | null;
  lastPlayed: LastPlayedCardBanner | null;
  turnSequence: number;
}

export interface AdventureClimateProfile {
  disallowDay?: boolean;
  disallowNight?: boolean;
  disallowRain?: boolean;
  doubleFullMoon?: boolean;
  doubleBlazingSun?: boolean;
  doubleRain?: boolean;
  doubleMoonlessNight?: boolean;
  forceChaosFromRound1?: boolean;
  startWithStorm?: boolean;
  forceStormWhenRaining?: boolean;
  doubleEternalNight?: boolean;
}
