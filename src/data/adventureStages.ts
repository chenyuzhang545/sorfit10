import type {
  AdventureRunState,
  AdventureStageAssignment,
  AdventureStageDefinition,
} from '../types/adventure';
import type { CharacterId } from '../types/game';

export const ALL_CHARACTER_IDS: CharacterId[] = [
  'akatsuki',
  'sotetsu',
  'kagetsuki',
  'idiyas',
  'endarat',
  'calaway',
  'yuyuchen',
  'shulk',
  'li',
  'karma',
  'manas',
  'lushadela',
  'ailan',
  'celesa',
  'ine',
  'luoluowei',
  'nitona',
  'daioshuke',
  'vivian_anastasia',
  'author',
];

const BLADE_DOJO_CHARS: CharacterId[] = [
  'akatsuki',
  'sotetsu',
  'yuyuchen',
  'shulk',
  'li',
  'ine',
];

const WHITE_HAIR_CHARS: CharacterId[] = [
  'shulk',
  'li',
  'lushadela',
  'celesa',
  'luoluowei',
  'vivian_anastasia',
];

export const ADVENTURE_POOL_STAGES: AdventureStageDefinition[] = [
  {
    id: 'mist_gate',
    name: '霧鎖古城門',
    subtitle: '月夜古剎 · 刃影交鋒',
    description:
      '濃霧瀰漫的千年古城門樓，烈日始終無法穿透高聳城垣。寒光與銀月在古道上交織，唯有看破迷霧的劍意方能殺出重圍。',
    accentColor: '#93C5FD',
    climateProfile: {
      disallowDay: true,
      doubleFullMoon: true,
    },
    climateRulesText: [
      '不會出現任何「白晝」類型氣候（恆為黑夜或永夜）',
      '「滿月」出現機率翻倍',
    ],
    enemyPool: ['sotetsu', 'kagetsuki'],
    fixedEnemies: ['sotetsu', 'kagetsuki'],
  },
  {
    id: 'chrono_fortress',
    name: '守護時空的堡壘',
    subtitle: '時鐘高塔 · 裂隙秩序',
    description:
      '佇立於世界盡頭的古老時鐘高塔，齒輪轉動聲與劍鳴迴盪不歇。扭曲的時間流讓晝夜失去了既定順序，每一回合都可能迎來截然不同的天象考驗。',
    accentColor: '#38BDF8',
    climateProfile: {
      forceChaosFromRound1: true,
      disallowRain: true,
    },
    climateRulesText: [
      '開場即進入「晝夜紊亂」，每回合皆可能切換天象',
      '不會出現任何「降雨」類型氣候',
    ],
    enemyPool: ['shulk', 'yuyuchen'],
    fixedEnemies: ['shulk', 'yuyuchen'],
  },
  {
    id: 'iron_bastion',
    name: '鐵壁迴廊之誓',
    subtitle: '聖光防線 · 鋼鐵誓約',
    description:
      '高懸烈陽之下的巍峨長廊，歷經百戰的護盾與火力在此築起不破防線。炙熱光芒將黑夜徹底驅散，考驗挑戰者突破重甲與砲火的決心。',
    accentColor: '#F59E0B',
    climateProfile: {
      disallowNight: true,
      doubleBlazingSun: true,
    },
    climateRulesText: [
      '不會出現任何「黑夜」類型氣候（恆為白晝或烈陽）',
      '「烈陽」出現機率翻倍',
    ],
    enemyPool: ['idiyas', 'calaway'],
    fixedEnemies: ['idiyas', 'calaway'],
  },
  {
    id: 'challengers_town',
    name: '強者環伺的小鎮',
    subtitle: '邊境古鎮 · 群雄聚首',
    description:
      '看似平靜的砂石邊境小鎮，實則匯聚了各地名動一時的強豪與隱士。乾燥晴朗的天空下沒有絲毫雨意，唯有純粹的武技與臨場應變能分出勝負。',
    accentColor: '#F97316',
    climateProfile: {
      disallowRain: true,
    },
    climateRulesText: [
      '不會出現任何「降雨」類型氣候',
      '晝夜照常依序輪替，後期轉為晝夜紊亂',
    ],
    enemyPool: ['luoluowei', 'vivian_anastasia'],
    fixedEnemies: ['luoluowei', 'vivian_anastasia'],
  },
  {
    id: 'whispering_forest',
    name: '靈雨低語的古森',
    subtitle: '翠幕深林 · 細雨幽冥',
    description:
      '林冠遮蔽了日光、終年細雨綿綿的靈脈古森。潮濕霧氣不僅滋養了草木生機，也讓潛伏於林蔭中的刺客與治癒者如魚得水。',
    accentColor: '#34D399',
    climateProfile: {
      disallowDay: true,
      doubleRain: true,
    },
    climateRulesText: [
      '不會出現任何「白晝」類型氣候（恆為黑夜或永夜）',
      '「降雨」與「暴風雨」出現機率翻倍',
    ],
    enemyPool: ['lushadela', 'manas'],
    fixedEnemies: ['lushadela', 'manas'],
  },
  {
    id: 'hell_altar',
    name: '祭壇前的地獄枷鎖',
    subtitle: '無光祭壇 · 因果深淵',
    description:
      '埋藏於地脈最深處的禁忌祭壇，幽暗紫焰映照著重重怨念與輪迴鎖鏈。此地陽光永不降臨，凡踏入祭壇者皆須面對來自冥界的詛咒考驗。',
    accentColor: '#C084FC',
    climateProfile: {
      disallowDay: true,
    },
    climateRulesText: [
      '不會出現任何「白晝」類型氣候（恆為黑夜或永夜）',
      '深淵闇影籠罩全場',
    ],
    enemyPool: ['endarat', 'karma'],
    fixedEnemies: ['endarat', 'karma'],
  },
  {
    id: 'steel_arsenal',
    name: '鋼鐵破軍的兵工廠',
    subtitle: '超頻機樞 · 疾速火線',
    description:
      '晝夜運轉不息的鋼鐵軍工樞紐，蒸氣動力與精密齒輪為守備軍注入額外動能，使對手的基礎速度顯著加快。',
    accentColor: '#60A5FA',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: ['對手全體基礎速度提升 2 點'],
    enemyPool: ['daioshuke', 'celesa'],
    fixedEnemies: ['daioshuke', 'celesa'],
    enemyBaseSpeedBonus: 2,
  },
  {
    id: 'mythic_ruins',
    name: '埋藏神話的遺跡',
    subtitle: '古老聖域 · 秘力增幅',
    description:
      '沉睡於大漠與星辰之間的古神話遺構，殘存的神諭與星光共振大幅強化了駐守強者的進攻鋒芒。',
    accentColor: '#FBBF24',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: ['對手全體攻擊力提升 15 點'],
    enemyPool: ['idiyas', 'nitona'],
    fixedEnemies: ['idiyas', 'nitona'],
    enemyAtkBonus: 15,
  },
  {
    id: 'dead_daylily_realm',
    name: '死者的日光蘭之境',
    subtitle: '幽冥花海 · 生死邊界',
    description:
      '開滿蒼白日光蘭的亡者淨土，冥界鎮守者與死靈花主聯手守護於此，踏入之人必將承受深淵侵蝕與死氣的雙重審判。',
    accentColor: '#CBD5E1',
    climateProfile: {
      disallowDay: true,
    },
    climateRulesText: [
      '不會出現任何「白晝」類型氣候（恆為黑夜或永夜）',
      '幽冥死氣與白花結界交織',
    ],
    enemyPool: ['endarat', 'ailan'],
    fixedEnemies: ['endarat', 'ailan'],
  },
  {
    id: 'creator_realm_439',
    name: '創世者所在的439',
    subtitle: '次元中樞 · 造物聖域',
    description:
      '立於萬千戰場背後的神秘次元座標「439」，碧海劍影與造物主親自駐守其中，審視每一位試圖改寫命運的挑戰者。',
    accentColor: '#FACC15',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    enemyPool: ['li', 'author'],
    fixedEnemies: ['li', 'author'],
  },
  {
    id: 'blade_dojo',
    name: '刀劍鋒鳴的道場',
    subtitle: '純粹劍道 · 以刃會友',
    description:
      '只承認刀劍之道的古武道場，非此列之兵器與術法皆不得登台。雙方僅能派遣道場認可的六位劍士與御刃者交鋒。',
    accentColor: '#FB923C',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: [
      '玩家僅能選擇曉、蒼鐵、禹玉晨、羅恩賽斯特、璃、伊涅六位角色出戰',
    ],
    enemyPool: ['akatsuki', 'ine'],
    fixedEnemies: ['akatsuki', 'ine'],
    allowedPlayerChars: BLADE_DOJO_CHARS,
  },
  {
    id: 'white_hair_wasteland',
    name: '白髮主宰的荒境',
    subtitle: '銀霜荒界 · 蒼白統御',
    description:
      '銀髮與蒼白靈力支配的無垠荒境，領域內的六位白髮強者主宰著戰場法則，玩家無法派出此六位角色進入對決。',
    accentColor: '#E2E8F0',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: [
      '玩家無法選擇羅恩賽斯特、璃、露夏德菈、瑟蕾莎、洛洛薇、Vivian & Anastasia 出戰本關',
    ],
    enemyPool: ['li', 'vivian_anastasia'],
    fixedEnemies: ['li', 'vivian_anastasia'],
    disallowedPlayerChars: WHITE_HAIR_CHARS,
  },
  {
    id: 'lost_blade_resonance',
    name: '失落的刃鳴',
    subtitle: '暴風古原 · 孤刃絕響',
    description:
      '遺落於戰史裂隙的古戰場廢墟，折斷的兵刃仍隨著狂風低鳴不絕。開場便被驟起的暴風雨與無月闇影吞噬，心合劍士與本源裁決者聯手於雷鳴之中靜候挑戰者。',
    accentColor: '#38BDF8',
    climateProfile: {
      startWithStorm: true,
      doubleRain: true,
      forceStormWhenRaining: true,
      doubleMoonlessNight: true,
      doubleEternalNight: true,
    },
    climateRulesText: [
      '開場第 1 回合即降臨「暴風雨」',
      '第 3 回合起降雨機率翻倍（50%），且觸發降雨時必定為「暴風雨」（不會出現一般降雨）',
      '黑夜時「無月暗夜」出現機率翻倍，第 7 回合起「永夜」升級機率翻倍',
    ],
    enemyPool: ['akatsuki', 'shulk'],
    fixedEnemies: ['akatsuki', 'shulk'],
  },
];

export const ADVENTURE_FINAL_STAGES: AdventureStageDefinition[] = [
  {
    id: 'citadel_antechamber',
    name: '決戰之城．前殿',
    subtitle: '終戰序幕 · 城門血戰',
    description:
      '穿過歷戰荒境後抵達的決戰之城外殿，來自全陣容的頂尖守衛於此列陣迎擊，作為最後三連戰的首道關門。',
    accentColor: '#F59E0B',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: ['決戰最終三關第一戰 · 對手自全體 20 名角色中隨機抽選 2 名'],
    enemyPool: ALL_CHARACTER_IDS,
    isFinale: true,
  },
  {
    id: 'citadel_main_hall',
    name: '決戰之城．主殿',
    subtitle: '中樞決死 · 榮耀迴廊',
    description:
      '高聳穹頂之下的決戰之城中樞大殿，通往王座的最後門扉近在咫尺，全陣容強者皆可能在此阻斷前路。',
    accentColor: '#F97316',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: ['決戰最終三關第二戰 · 對手自全體 20 名角色中隨機抽選 2 名'],
    enemyPool: ALL_CHARACTER_IDS,
    isFinale: true,
  },
  {
    id: 'citadel_throne',
    name: '決戰之城．王座',
    subtitle: '最終決戰 · 巔峰加冕',
    description:
      '萬劍朝宗的決戰之城最高王座，擊破此關鎮守的兩位巔峰強者，即可制霸全部十六關、寫下冒險傳說。',
    accentColor: '#EF4444',
    climateProfile: {},
    climateRulesText: ['依標準天象規則輪替（第 7 回合起進入晝夜紊亂）'],
    stageRulesText: ['決戰最終三關最終戰 · 對手自全體 20 名角色中隨機抽選 2 名'],
    enemyPool: ALL_CHARACTER_IDS,
    isFinale: true,
  },
];

function shuffleStages<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickTwoEnemies(pool: CharacterId[]): [CharacterId, CharacterId] {
  const candidates = pool.length >= 2 ? [...pool] : [...ALL_CHARACTER_IDS];
  const firstIdx = Math.floor(Math.random() * candidates.length);
  const first = candidates.splice(firstIdx, 1)[0];
  const secondIdx = Math.floor(Math.random() * candidates.length);
  const second = candidates[secondIdx] ?? first;
  return [first, second];
}

export const ADVENTURE_CHARACTER_COOLDOWN_STAGES = 4;

export interface AdventureCharAvailability {
  allowedByStage: boolean;
  cooldownLocked: boolean;
  emergencyUnlocked: boolean;
  unlockStageNumber: number | null;
  remainingCooldownStages: number;
  selectable: boolean;
}

export function isCharAllowedInAdventureStage(
  stage: AdventureStageDefinition,
  charId: CharacterId
): boolean {
  if (stage.allowedPlayerChars && !stage.allowedPlayerChars.includes(charId)) {
    return false;
  }
  if (stage.disallowedPlayerChars && stage.disallowedPlayerChars.includes(charId)) {
    return false;
  }
  return true;
}

/**
 * Evaluates character availability for the current adventure stage:
 * - Selected characters are locked until 4 stages later (currentStageIndex - lastUsed >= 4).
 * - If a heavily restricted stage (e.g. blade dojo with 6 allowed characters) would otherwise
 *   have fewer than 2 selectable characters due to prior picks, the oldest-used characters in
 *   that pool are exempted so the run cannot softlock.
 */
export function getAdventureStageCharAvailabilityMap(
  stage: AdventureStageDefinition,
  currentStageIndex: number,
  lastUsedStageByChar?: Partial<Record<CharacterId, number>>
): Record<CharacterId, AdventureCharAvailability> {
  const result = {} as Record<CharacterId, AdventureCharAvailability>;
  const strictLockedAllowed: Array<{ charId: CharacterId; lastUsed: number }> = [];
  let strictSelectableCount = 0;

  for (const charId of ALL_CHARACTER_IDS) {
    const allowedByStage = isCharAllowedInAdventureStage(stage, charId);
    const lastUsed = lastUsedStageByChar?.[charId];
    const diff = lastUsed === undefined ? Infinity : currentStageIndex - lastUsed;
    const rawLocked = lastUsed !== undefined && diff < ADVENTURE_CHARACTER_COOLDOWN_STAGES;
    const remainingCooldownStages = rawLocked
      ? Math.max(1, ADVENTURE_CHARACTER_COOLDOWN_STAGES - diff)
      : 0;
    const unlockStageNumber =
      rawLocked && lastUsed !== undefined
        ? lastUsed + ADVENTURE_CHARACTER_COOLDOWN_STAGES + 1
        : null;

    if (allowedByStage) {
      if (rawLocked && lastUsed !== undefined) {
        strictLockedAllowed.push({ charId, lastUsed });
      } else {
        strictSelectableCount += 1;
      }
    }

    result[charId] = {
      allowedByStage,
      cooldownLocked: rawLocked,
      emergencyUnlocked: false,
      unlockStageNumber,
      remainingCooldownStages,
      selectable: allowedByStage && !rawLocked,
    };
  }

  if (strictSelectableCount < 2 && strictLockedAllowed.length > 0) {
    strictLockedAllowed.sort((a, b) => a.lastUsed - b.lastUsed);
    const needed = 2 - strictSelectableCount;
    for (let i = 0; i < Math.min(needed, strictLockedAllowed.length); i++) {
      const targetId = strictLockedAllowed[i].charId;
      result[targetId] = {
        ...result[targetId],
        cooldownLocked: false,
        emergencyUnlocked: true,
        selectable: true,
      };
    }
  }

  return result;
}

export function createNewAdventureRun(): AdventureRunState {
  const orderedStages: AdventureStageDefinition[] = [
    ...shuffleStages(ADVENTURE_POOL_STAGES),
    ...ADVENTURE_FINAL_STAGES,
  ];

  const stages: AdventureStageAssignment[] = orderedStages.map((stage) => ({
    stage,
    enemies: stage.fixedEnemies
      ? ([...stage.fixedEnemies] as [CharacterId, CharacterId])
      : pickTwoEnemies(stage.enemyPool),
  }));

  return {
    runId: `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    stages,
    currentStageIndex: 0,
    clearedStages: 0,
    retriesRemaining: 2,
    failuresCount: 0,
    lastStageFailedRetry: null,
    usedCharacters: [],
    lastUsedStageByChar: {},
    stageRoundRecords: [],
    totalRounds: 0,
    status: 'IN_PROGRESS',
  };
}
