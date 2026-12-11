import type {
  CardDefinition,
  CharacterDefinition,
  CharacterId,
  GameDifficulty,
} from '../types/game.ts';
import {
  AKATSUKI_EDGE_DECK,
  ANASTASIA_CHAOS_DECK,
  CHARACTERS,
  CHARACTER_LIST,
  ENDARAT_HELL_DECK,
  LUOLUOWEI_GUESS_CARD_DEFS,
} from './characters.ts';

export const SIMPLE_EXCLUDED_CARD_IDS = new Set<string>([
  // 曉
  'aki_weigo',
  'aki_three_step',
  'aki_tenko',
  'aki_chasing_flash',
  // 蒼鐵
  'sot_crush',
  'sot_charge',
  'sot_warspirit',
  // 影月
  'kag_ambush',
  'kag_shadowstep',
  // 海莉
  'idy_shield_bash',
  'idy_supplication',
  // 恩達拉特
  'end_dark_charge',
  'end_maneuver',
  'end_demon_grasp',
  // 卡拉維
  'cal_life_and_death',
  'cal_gallop',
  // 禹玉晨
  'yuy_eternal_duel',
  'yuy_long_term',
  'yuy_abstract',
  // 璃
  'li_spring_flash',
  'li_water_sleeve',
  // 瑪娜絲
  'manas_along_stream',
  'manas_white_blossom',
  'manas_fallen_leaves',
  // 露夏德菈
  'lus_gaze_fate',
  'lus_gentle_light',
  'lus_moon_emerges',
  // 艾蘭．希耶妲
  'ailan_reincarnation',
  // 瑟蕾莎
  'celesa_emergency_repair',
  'celesa_cover_retreat',
  // 洛洛薇
  'luo_clear_mirror',
]);

const SIMPLE_CARD_OVERRIDES: Record<string, Partial<CardDefinition>> = {
  aki_battou: {
    summary: '100% 攻擊力傷害 · 下回合速度 +2',
    description: '造成 100% 攻擊力的傷害，並使自身速度在下回合提高 2（持續 2 回合）。',
    briefDescription: '斬出攻擊力傷害並提升下回合速度。',
  },
  ailan_death_price: {
    summary: '扣減 50% 最大生命、自疊 2 層侵蝕；依侵蝕層數強化隊友下次攻擊',
    description:
      '扣減 50% 自身最大生命值並獲得 2 層「死亡侵蝕」；隨後依據自身目前「死亡侵蝕」數量，使隊友下一次攻擊的傷害提升「數量 × 2.5%」。',
    briefDescription: '扣減自身生命換取「死亡侵蝕」，並依侵蝕層數強化隊友下次攻擊。',
    traitLabel: '自損換層 · 強攻隊友',
  },
};

const SIMPLE_CHARACTER_TEXT_OVERRIDES: Partial<
  Record<
    CharacterId,
    Partial<
      Pick<
        CharacterDefinition,
        'battleIntro' | 'passiveName' | 'passiveDescription' | 'shortPassive' | 'keyMechanic'
      >
    >
  >
> = {
  akatsuki: {
    keyMechanic: '守勢反彈 · 雙牌組切換',
  },
  sotetsu: {
    battleIntro: '擁有高額護甲與免傷的重裝武士',
    passiveName: '重鎧',
    shortPassive: '每回合補滿 12 甲，每點護甲提供 0.7% 傷害減免。',
    keyMechanic: '堆甲免傷 · 泰山終結',
    passiveDescription:
      '每回合重新擁有 12 點護甲；每一點護甲提供 0.7% 傷害減免（非無視護甲傷害，全角色護甲皆套用此免傷規則）。',
  },
  kagetsuki: {
    shortPassive: '每次出牌對速度低於自己的目標固定追加 35 點傷害。',
    keyMechanic: '高速追擊 · 流血劇毒 · 地獄門引爆',
    passiveDescription: '每次出牌時，對速度比自己低的敵人固定造成 35 點傷害。',
  },
  idiyas: {
    keyMechanic: '高頻破甲 · 白影護盾 · 四張奧義',
  },
  endarat: {
    passiveName: '闇騎',
    shortPassive: '騎士形態極速突擊；血量歸零後下馬重設為 700 命「地獄」形態。',
    keyMechanic: '下馬變身 · 索命反彈',
    passiveDescription:
      '初始騎乘戰馬使用「騎士」牌組（320 命 / 100 攻 / 37 速）；手牌只剩「墮落」時，提供「跳過回合」選項。血量低於 0 後會下馬、改為使用「地獄」牌組，生命值重設為 700、攻擊上升至 120、速度為 16。',
  },
  calaway: {
    keyMechanic: '鷹眼連射疊層 · 多段開火 · 暴擊走火',
  },
  yuyuchen: {
    keyMechanic: '輪轉時空疊層 · 多段傷害 · 時空減傷',
  },
  li: {
    shortPassive:
      '每回合回血、每層「潮濕」+2.5%傷且免疫潮濕失手、單次受擊上限 17% 命；棄特定輔牌補瀑流斬。',
    passiveDescription:
      '每回合開始時恢復自身 8% 已損失生命值；每當獲得「潮濕」時，額外回復 1% 已損失生命值，且自身每擁有 1 層「潮濕」便獲得 2.5% 的傷害加成；在二對二模式裡，若隊友血量低於 35% 最大生命，每回合開始時為隊友恢復 3.5% 最大生命值。單次受到的最高傷害不會超過 17% 自身最大生命；「潮濕」可無限疊加（他者失手機率上限 60%），且璃不再因「潮濕」而失手。若從手牌丟棄「踏浪遠行」或「清泉凝望」，立即將一張「瀑流斬」加入手牌。',
  },
  manas: {
    shortPassive:
      '自己或隊友陣亡時以 35% 最大生命復活（每場限 1 次，無法復活疊滿 8 層「死亡侵蝕」而死者）；全技能可選自己或隊友，滿血溢出治療以 50% 轉化為 2 回合「屏障」。',
    passiveDescription:
      '自己或隊友死亡時立即將其復活並恢復 35% 最大生命（每場對戰至多觸發一次；但無法復活因疊滿 8 層「死亡侵蝕」而死的角色）。所有技能皆可選擇對自己或隊友施放；若被治療者生命全滿，溢出回復將以 50% 轉化為「屏障」（1 點抵擋 1 點傷害，持續 2 回合）。降雨氣候出牌恢復自身 0.5% 最大生命；暴風雨時速度 +7，但受傷增加 20%。',
  },
  luoluowei: {
    shortPassive:
      '手牌除「妄想成真」外皆背面朝上，出牌須選定後猜測；棄牌消耗輪次並每棄 1 張 +15 甲(2T)；黑夜系受傷 -10%。',
    keyMechanic: '盲手臆測 · 棄牌疊甲 · 妄想改寫真實',
    passiveDescription:
      '洛洛薇的手牌（除「妄想成真」外）在手牌中皆為背面朝上，無法看見牌面內容，出牌動作為：選定一張背面手牌並猜測其為何種卡牌；猜對則發動效果，猜錯則無效並丟棄該牌。洛洛薇棄牌時會消耗出牌輪次，且每次丟棄手牌獲得 15 點護甲（持續兩回合）。手牌為零時不視為無手牌，在無手牌情況下提供「跳過回合」選項。此外，在「黑夜」類型氣候下受到的傷害降低 10%。',
  },
};

export function normalizeDifficulty(difficulty?: GameDifficulty | null): GameDifficulty {
  return difficulty === 'simple' ? 'simple' : 'normal';
}

const SIMPLE_DISABLED_CHAR_IDS = new Set<CharacterId>([
  'karma',
  'daioshuke',
  'nitona',
  'vivian_anastasia',
]);

export function isCharacterSelectableInDifficulty(
  charId: CharacterId,
  difficulty: GameDifficulty
): boolean {
  if (difficulty === 'simple' && SIMPLE_DISABLED_CHAR_IDS.has(charId)) {
    return false;
  }
  return true;
}

export function getSelectableCharacters(difficulty: GameDifficulty): CharacterDefinition[] {
  return CHARACTER_LIST.filter((c) => isCharacterSelectableInDifficulty(c.id, difficulty));
}

export function sanitizeCharTupleForDifficulty(
  pair: [CharacterId, CharacterId],
  difficulty: GameDifficulty
): [CharacterId, CharacterId] {
  if (difficulty !== 'simple') return pair;
  const fallbackOrder: CharacterId[] = ['akatsuki', 'sotetsu', 'kagetsuki', 'idiyas'];
  const pickFallback = (avoid?: CharacterId): CharacterId =>
    fallbackOrder.find((id) => id !== avoid && isCharacterSelectableInDifficulty(id, 'simple')) ??
    'akatsuki';
  const first = isCharacterSelectableInDifficulty(pair[0], 'simple') ? pair[0] : pickFallback(pair[1]);
  const second = isCharacterSelectableInDifficulty(pair[1], 'simple') ? pair[1] : pickFallback(first);
  return [first, second];
}

export function filterDeckForDifficulty(
  specs: CardDefinition[],
  difficulty: GameDifficulty
): CardDefinition[] {
  if (difficulty !== 'simple') return specs;
  return specs
    .filter((card) => !SIMPLE_EXCLUDED_CARD_IDS.has(card.id))
    .map((card) => {
      const override = SIMPLE_CARD_OVERRIDES[card.id];
      return override ? { ...card, ...override } : card;
    });
}

export function getEffectiveDeckSpec(
  charId: CharacterId,
  difficulty: GameDifficulty
): CardDefinition[] {
  return filterDeckForDifficulty(CHARACTERS[charId].deckSpec, difficulty);
}

export function getEffectiveAkatsukiEdgeDeck(difficulty: GameDifficulty): CardDefinition[] {
  return filterDeckForDifficulty(AKATSUKI_EDGE_DECK, difficulty);
}

export function getEffectiveEndaratHellDeck(difficulty: GameDifficulty): CardDefinition[] {
  return filterDeckForDifficulty(ENDARAT_HELL_DECK, difficulty);
}

export function getEffectiveAnastasiaChaosDeck(difficulty: GameDifficulty): CardDefinition[] {
  return filterDeckForDifficulty(ANASTASIA_CHAOS_DECK, difficulty);
}

export function getEffectiveLuoluoweiGuessDefs(difficulty: GameDifficulty): CardDefinition[] {
  return filterDeckForDifficulty(LUOLUOWEI_GUESS_CARD_DEFS, difficulty);
}

export function getEffectiveCharacterDefinition(
  charId: CharacterId,
  difficulty: GameDifficulty
): CharacterDefinition {
  const base = CHARACTERS[charId];
  if (difficulty !== 'simple') return base;
  const textOverride = SIMPLE_CHARACTER_TEXT_OVERRIDES[charId];
  return {
    ...base,
    ...textOverride,
    deckSpec: filterDeckForDifficulty(base.deckSpec, 'simple'),
  };
}
