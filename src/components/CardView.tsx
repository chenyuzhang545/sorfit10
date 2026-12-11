import React from 'react';
import { Shield, Sparkles, Sword, Zap } from 'lucide-react';
import {
  AKATSUKI_EDGE_DECK,
  ANASTASIA_CHAOS_DECK,
  CELESA_TANK_DECK,
  CELESA_TURRET_DECK,
  CELESA_ULTIMATE_WEAPON_DECK,
  CHARACTER_LIST,
  ENDARAT_HELL_DECK,
} from '../data/characters';
import {
  CardCategory,
  CardColorTheme,
  CardInstance,
  GameDifficulty,
  PlayerState,
  SceneClimateState,
} from '../types/game';
import {
  getAnastasiaClimateMultiplier,
  getKarmaClimateMultiplier,
  isDayClimate,
  isFullMoon,
  isNightClimate,
  isRainClimate,
} from '../utils/climate';

export type CardDescriptionMode = 'detailed' | 'concise';

const CARD_BRIEF_MAP: Record<string, string> = (() => {
  const map: Record<string, string> = {
    luo_miss: '猜測與實際牌面不符，無效果並直接丟棄。',
  };
  const registerSpecs = (specs: Array<{ id: string; briefDescription?: string; summary: string }>) => {
    for (const s of specs) {
      if (s.briefDescription) {
        map[s.id] = s.briefDescription;
      }
    }
  };
  for (const ch of CHARACTER_LIST) {
    registerSpecs(ch.deckSpec);
  }
  registerSpecs(AKATSUKI_EDGE_DECK);
  registerSpecs(ENDARAT_HELL_DECK);
  registerSpecs(ANASTASIA_CHAOS_DECK);
  registerSpecs(CELESA_TURRET_DECK);
  registerSpecs(CELESA_TANK_DECK);
  registerSpecs(CELESA_ULTIMATE_WEAPON_DECK);
  return map;
})();

export function stripNumericDescriptions(text?: string): string {
  if (!text) return '';
  return text
    .replace(/\d+(?:\.\d+)?\s*[%％倍層張回次點秒×+＋-－/]*/g, '')
    .replace(/[＋+×/·\s]+$/g, '')
    .replace(/^[＋+×/·\s]+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getConciseCardSummary(
  card: { defId?: string; id?: string; briefDescription?: string; summary: string }
): string {
  const key = card.defId ?? card.id ?? '';
  const mapped = (key ? CARD_BRIEF_MAP[key] : undefined) ?? card.briefDescription;
  if (mapped) return mapped;
  return stripNumericDescriptions(card.summary) || '發動角色專屬效果。';
}

function getConciseBottomLabel(
  card: CardInstance,
  owner: PlayerState,
  isDiscardMode: boolean,
  isDiscardSelected: boolean,
  difficulty: GameDifficulty = 'normal'
): string {
  if (isDiscardMode) {
    if (owner.charId === 'karma') return '點擊棄牌（消耗反擊）';
    if (owner.charId === 'ine' && !owner.isSummon) {
      return isDiscardSelected ? '已選入棄牌（可再選他牌）' : '看破：棄牌補牌且有機會免耗次';
    }
    if (owner.charId === 'celesa' && !owner.isSummon) {
      return '點擊棄牌提升速度並獲戰術';
    }
    if (
      owner.charId === 'li' &&
      (card.defId === 'li_water_sleeve' ||
        card.defId === 'li_wave_stride' ||
        card.defId === 'li_clear_spring')
    ) {
      return '棄牌加速並補入瀑流斬';
    }
    return '點擊棄牌提升速度';
  }

  if (card.defId === 'aki_battou' && difficulty !== 'simple' && owner.weigoStacks > 0) return '威合增傷就緒';
  if (card.defId === 'aki_iai_flash' && owner.iaiParryStacks >= 3) return '守勢圓滿 · 劍氣全體追擊';
  if (card.defId === 'ine_thrust' && (owner.ineOpeningStacks ?? 0) > 0) return '起手銜接 · 增傷加速';
  if (card.defId === 'ine_uppercut' && (owner.ineIntoArrayStacks ?? 0) > 0) return '入陣銜接 · 強化附流星';
  if (card.defId === 'ine_starbreaker' && (owner.ineMeteorRounds ?? 0) > 0) return '流星就緒 · 爆發終結技';
  if (card.defId === 'dai_charge') return '護甲防禦或填入「＃」';
  if (card.defId === 'dai_gear_slash') return '齒輪劍擊或填入「＊」';
  if (card.defId === 'dai_drive_core') return '回復生命或填入「＆」';
  if (card.defId === 'dai_omni_part') return '填入萬能符號「！」';
  if (card.defId === 'dai_signal_flood') return '1回合全電容效果啟動';
  if (card.defId === 'va_chaos_transform') return '不耗次數切換至 Anastasia';
  if (card.defId === 'va_order_return') return '不耗次數切換至 Vivian';
  if (card.defId === 'va_conservation_arrow') return '消耗至多 3 層秩序進行連射';
  if (card.defId === 'va_origin_law') return '消耗至多 3 層秩序回復自身生命';
  if (card.defId === 'va_otherworld_blessing') return '下3次改傷 Anastasia (2T) · 不觸發被動';
  if (card.defId === 'va_turbulent_scout') return '消耗至多 3 層渾沌於反世界連擊';
  if (card.defId === 'va_otherworld_support') return '恢復反世界自己或隊友 37.5% 生命';
  if (card.defId === 'va_heaven_chaos_ruin') return '消耗至多 3 層渾沌提升攻擊 (2T)';
  if (card.defId === 'author_smile') return '50% 機率好心情 +4%';
  if (card.defId === 'author_laugh') return '25% 機率好心情 +8%';
  if (card.defId === 'author_rocking_horse') return '必定獲得好心情 +14%';

  const cleanTrait = stripNumericDescriptions(card.traitLabel);
  if (cleanTrait) return cleanTrait;

  if (card.category === 'attack') return '點擊對目標發動斬擊';
  if (card.category === 'defense') return '點擊架起防禦守勢';
  if (card.category === 'ultimate') return '點擊釋放奧義絕技';
  return '點擊發動蓄勢效果';
}

interface CardViewProps {
  card: CardInstance;
  owner: PlayerState;
  opponent: PlayerState;
  allyTarget?: PlayerState;
  eternalTarget?: PlayerState;
  teamMembers?: PlayerState[];
  climate?: SceneClimateState;
  descriptionMode?: CardDescriptionMode;
  difficulty?: GameDifficulty;
  isInteractive: boolean;
  isHidden?: boolean;
  isDiscardMode?: boolean;
  isDiscardSelected?: boolean;
  shortcutNumber?: number;
  onPlay?: () => void;
}

const CARD_BACK_URL = '/src/assets/images/card_back_pattern_1795431342359.jpg';

const CATEGORY_STYLE: Record<
  CardCategory,
  { accentBar: string; label: string; labelColor: string; Icon: typeof Sword }
> = {
  attack: {
    accentBar: 'bg-[#C83E37]',
    label: '劍技',
    labelColor: 'text-[#9F2B25]',
    Icon: Sword,
  },
  defense: {
    accentBar: 'bg-[#2C6B9E]',
    label: '守勢',
    labelColor: 'text-[#1E4F78]',
    Icon: Shield,
  },
  buff: {
    accentBar: 'bg-[#B8862D]',
    label: '蓄勢',
    labelColor: 'text-[#8C6216]',
    Icon: Zap,
  },
  ultimate: {
    accentBar: 'bg-[#6D28D9]',
    label: '奧義',
    labelColor: 'text-[#5B21B6]',
    Icon: Sparkles,
  },
};

const COLOR_THEME_STYLE: Record<
  CardColorTheme,
  {
    accentBar: string;
    labelColor: string;
    activeCard: string;
    inactiveCard: string;
    estimateColor: string;
  }
> = {
  sky: {
    accentBar: 'bg-[#0284C7]',
    labelColor: 'text-[#0369A1]',
    activeCard:
      'bg-[#E0F2FE] text-[#0C4A6E] border-[#0284C7] shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#0369A1] active:translate-y-0',
    inactiveCard: 'bg-[#E0F2FE]/70 text-[#0C4A6E] border-[#38BDF8]/50 opacity-65 cursor-not-allowed',
    estimateColor: 'text-[#0369A1]',
  },
  teal: {
    accentBar: 'bg-[#0D9488]',
    labelColor: 'text-[#0F766E]',
    activeCard:
      'bg-[#CCFBF1] text-[#134E4A] border-[#0D9488] shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#0F766E] active:translate-y-0',
    inactiveCard: 'bg-[#CCFBF1]/70 text-[#134E4A] border-[#2DD4BF]/50 opacity-65 cursor-not-allowed',
    estimateColor: 'text-[#0F766E]',
  },
  yellow: {
    accentBar: 'bg-[#CA8A04]',
    labelColor: 'text-[#A16207]',
    activeCard:
      'bg-[#FEF9C3] text-[#713F12] border-[#CA8A04] shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#A16207] active:translate-y-0',
    inactiveCard: 'bg-[#FEF9C3]/75 text-[#713F12] border-[#EAB308]/50 opacity-65 cursor-not-allowed',
    estimateColor: 'text-[#92400E]',
  },
  purple: {
    accentBar: 'bg-[#7C3AED]',
    labelColor: 'text-[#6D28D9]',
    activeCard:
      'bg-[#EDE9FE] text-[#4C1D95] border-[#7C3AED] shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#6D28D9] active:translate-y-0',
    inactiveCard: 'bg-[#EDE9FE]/75 text-[#4C1D95] border-[#8B5CF6]/50 opacity-65 cursor-not-allowed',
    estimateColor: 'text-[#5B21B6]',
  },
  red: {
    accentBar: 'bg-[#DC2626]',
    labelColor: 'text-[#B91C1C]',
    activeCard:
      'bg-[#FEE2E2] text-[#7F1D1D] border-[#DC2626] shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#B91C1C] active:translate-y-0',
    inactiveCard: 'bg-[#FEE2E2]/75 text-[#7F1D1D] border-[#EF4444]/50 opacity-65 cursor-not-allowed',
    estimateColor: 'text-[#991B1B]',
  },
};

function getDynamicEstimate(
  card: CardInstance,
  owner: PlayerState,
  opponent: PlayerState,
  allyTarget?: PlayerState,
  eternalTarget?: PlayerState,
  climate?: SceneClimateState,
  teamMembers?: PlayerState[],
  difficulty: GameDifficulty = 'normal'
): string | null {
  switch (card.defId) {
    case 'aki_battou': {
      const mult = Math.pow(2, owner.weigoStacks);
      const dmg = Math.round(owner.atk * mult);
      return owner.weigoStacks > 0 ? `預估 ${dmg} 傷 (威合×${mult})` : `預估 ${dmg} 傷`;
    }
    case 'aki_iai_flash':
      return owner.iaiParryStacks >= 3
        ? `滿層 3/3 · 全體 ${Math.round(opponent.maxHp / 25)} 傷`
        : `守勢反彈 (${owner.iaiParryStacks}/3 層)`;
    case 'aki_three_step': {
      const h1 = Math.round(owner.atk / 4);
      const h2 = Math.round(owner.atk / 3);
      const h3 = Math.round(owner.atk / 5);
      const trueBonus = Math.round(opponent.maxHp / 40);
      return `三段 ${h1}+${h2}+${h3} + ${trueBonus * 3}破甲`;
    }
    case 'aki_weigo': {
      const nextMult = Math.pow(2, owner.weigoStacks + 1);
      return `拔刀斬將變為 ${nextMult}×`;
    }
    case 'sot_cleave':
      return `預估 ${Math.round(owner.atk + owner.armor * 0.5)} 傷`;
    case 'sot_crush':
      return `預估 ${Math.round(owner.atk * 0.8)} 傷`;
    case 'sot_charge':
      return `預估 ${Math.round(owner.atk * 1.2)} 傷`;
    case 'sot_mountain':
      return `預估 ${Math.round(owner.armor * 3 + owner.atk)} 傷`;
    case 'kag_twin_slash':
      return `預估 ${Math.round(owner.atk * 0.5)} × 2 傷`;
    case 'kag_kunai':
      return `預估 ${Math.round(owner.atk * (2 / 3))} 傷`;
    case 'kag_ambush':
      return owner.speed > opponent.speed
        ? `高速暴擊 ${Math.round(owner.atk * 1.5)} 傷`
        : `預估 ${Math.round(owner.atk)} 傷`;
    case 'kag_shunpo': {
      const bonus = (opponent.bleedStacks + opponent.poisonStacks) * 24;
      return `預估 ${Math.round(owner.atk)} + ${bonus} 破甲`;
    }
    case 'idy_lance':
    case 'idy_shield_bash':
      return `預估 ${Math.round(owner.atk)} 破甲傷`;
    case 'idy_prayer': {
      const t = allyTarget ?? owner;
      const heal = Math.round((t.maxHp - t.hp) * 0.15);
      return t.id === owner.id ? `回復 ${heal} 已損生命` : `對 ${t.name} 回 ${heal} 命`;
    }
    case 'idy_supplication': {
      const t = allyTarget ?? owner;
      return t.id === owner.id ? '淨化自身全部負面' : `淨化 ${t.name} 負面`;
    }
    case 'idy_white_shadow':
      return '集滿 4 張全體造成各自 30% 傷';
    case 'idy_miracle':
      return '棄手牌 · 加 4 張萬破敵';
    case 'aki_edge_release':
      return '切換「鋒刃」牌組';
    case 'aki_shiniten':
      return '切回「心合」牌組';
    case 'aki_full_moon': {
      const dmg = Math.round(owner.atk * 1.25);
      return `預估 ${dmg} 傷 · 吸血 ${Math.round(dmg * 0.15)}`;
    }
    case 'aki_chasing_flash': {
      const dmg = Math.round(owner.atk * 0.7);
      const tenkoBonus = owner.tenkoRecords.reduce((s, r) => s + r.totalDamage, 0);
      return tenkoBonus > 0
        ? `預估 ${dmg}+${tenkoBonus} 天合 · 追擊 ${dmg}`
        : `預估 ${dmg} 傷 · 下次再傷 ${dmg}`;
    }
    case 'aki_tenko':
      return '蓄勢 2 次圓月斬';
    case 'end_dark_charge':
      return `預估 ${Math.round(owner.atk / 3)} 傷 · 降療 35%`;
    case 'end_night_slash':
      return `預估 ${Math.round(owner.atk / 3)} 傷 · 回 24 命`;
    case 'end_march':
      return '傷後速+3（2回合）· 再動+1';
    case 'end_high_speed_assassinate': {
      const dmg = Math.max(0, Math.round(owner.atk * 1.5 + (owner.speed - 40) * 7));
      return `預估 ${dmg} 傷 · 速度歸 37`;
    }
    case 'end_maneuver': {
      const healAmt = Math.max(1, Math.round(owner.maxHp / 20));
      return `每敵出牌回自身 ${healAmt} 命 (5%)`;
    }
    case 'end_hell_cleave':
      return `預估 ${Math.round(owner.atk * 1.25)} + ${Math.round(opponent.maxHp * 0.1)} 破甲`;
    case 'end_demon_grasp':
      return `預估 ${Math.round(owner.atk / 3)} 傷 · 出牌-2速(上限8)/${Math.round(opponent.maxHp / 50)}傷`;
    case 'end_claim_life':
      return '2 回合反彈 65% 傷害';
    case 'end_fall':
      return '扣 9999 命 · 闇騎下馬';
    case 'cal_aim': {
      const healBase = Math.round(owner.maxHp / 20);
      return `鷹眼 +1（上限 3）· 回 ${healBase} 命`;
    }
    case 'cal_reload':
      return '連射 +1（上限 3）· 速度 +1（3 回合）';
    case 'cal_fire': {
      const total = owner.rapidFireStacks * owner.eagleEyeStacks * 50;
      return total > 0
        ? `發射 ${owner.rapidFireStacks} 發 × ${owner.eagleEyeStacks * 50}（共 ${total}）`
        : `目前 鷹眼${owner.eagleEyeStacks}/3 · 連射${owner.rapidFireStacks}/3`;
    }
    case 'cal_gallop':
      return '解 2 負 · 速 +5 · 消敵 2 正';
    case 'cal_life_and_death':
      if (owner.hp > (owner.maxHp * 2) / 3) return '>67% 命：鷹眼+1 · 連射+1';
      if (owner.hp >= owner.maxHp / 3) return '33%~67%：鷹眼+2 · 連射+2';
      return `<33% 命：回復 ${Math.round(owner.maxHp / 5)} 命`;
    case 'cal_lucky_shot':
      return '鷹眼 +3 · 連射 +3';
    case 'yuy_eternal_duel': {
      const target = eternalTarget ?? opponent;
      if (owner.timeRotationStacks >= 3) {
        const rem = owner.timeRotationStacks - 3;
        const est = Math.round(Math.round(target.maxHp * 0.08) * (1 + Math.min(0.3, rem / 40)));
        return `消3層時空 · 全敵8%命（對${target.name}約${est}，無分擔）`;
      }
      const baseDmg = Math.round(target.maxHp * 0.06);
      const est = Math.round(baseDmg * (1 + Math.min(0.3, owner.timeRotationStacks / 40)));
      return `預估 ${est} 傷（打${target.name}，無分擔）`;
    }
    case 'yuy_quadrant_seal': {
      if (owner.timeRotationStacks >= 5) {
        const missing = Math.max(0, owner.maxHp - owner.hp);
        const heal = Math.round(missing * ((owner.timeRotationStacks * 7) / 200));
        return `消耗 ${owner.timeRotationStacks} 層 · 回 ${heal} 命`;
      }
      return '獲得 2 層「輪轉時空」';
    }
    case 'yuy_abstract': {
      const est = Math.round(
        Math.round(opponent.maxHp * 0.02) * (1 + Math.min(0.3, owner.timeRotationStacks / 40))
      );
      return `全體 2%（${opponent.name} ${est}）· 換位`;
    }
    case 'yuy_flash_strike': {
      if (owner.timeRotationStacks >= 4) {
        const rem = owner.timeRotationStacks - 4;
        const perHit = Math.round(
          Math.round((18 + opponent.maxHp * 0.035) * 0.8) * (1 + Math.min(0.3, rem / 40))
        );
        return `消耗4層 · ${perHit} × 5（共 ${perHit * 5}）`;
      }
      const perHit = Math.round(9 * (1 + Math.min(0.3, owner.timeRotationStacks / 40)));
      return `5 段 ${perHit} 傷（共 ${perHit * 5} 傷）`;
    }
    case 'yuy_long_term':
      return owner.rememberPlayedCardsThisRound
        ? `已啟用 · 已鎖定 ${owner.rememberedCardUids.length} 張`
        : '本回合後續出牌下回必抽';
    case 'yuy_transcend':
      return owner.timeRotationStacks > 0
        ? `消耗 ${owner.timeRotationStacks} 層 · 減傷 ${Math.min(100, Math.round(owner.timeRotationStacks * 12 * 0.34))}% (2T)`
        : '目前無時空層數可消耗';
    case 'yuy_infinite_realm':
      return '獲得 8 層「輪轉時空」';
    case 'shulk_monado_slash': {
      const baseDmg = owner.atk * (13 / 10);
      let dmg = owner.shulkSlashBoostActive ? Math.round(baseDmg * 1.35) : Math.round(baseDmg);
      const jumpDeputyBoost = owner.shulkJumpDeputyCharges > 0 && opponent.slot === 1;
      if (jumpDeputyBoost) {
        dmg = Math.round(dmg * 1.2);
      }
      const extras: string[] = [];
      if (owner.shulkSlashBoostActive) extras.push('殺+35%');
      if (jumpDeputyBoost) extras.push('襲·副將+20%');
      if (owner.shulkStunCharges > 0) extras.push(`附暈(${owner.shulkStunCharges})`);
      return extras.length > 0 ? `預估 ${dmg} 傷 (${extras.join('·')})` : `預估 ${dmg} 傷`;
    }
    case 'shulk_speed':
      return `下回合速度翻倍（預估 ${Math.round(owner.speed * 2 * 100) / 100}）`;
    case 'shulk_jump':
      return '2次打副將+20%傷 · 換位/閃避';
    case 'shulk_shield':
      return '下回合前 3 次受傷 -65%';
    case 'shulk_buster':
      return '下回合制裁 +35% 傷';
    case 'shulk_smash':
      return '下回合制裁暈眩對手（限1次）';
    case 'li_waterfall_slash': {
      const liWet = owner.timedModifiers
        .filter((m) => m.type === 'wet')
        .reduce((s, m) => s + m.amount, 0);
      const dmg = Math.round(Math.round(owner.atk * 0.8) * (1 + liWet / 40));
      const bonusPct = Math.round(liWet * 2.5 * 10) / 10;
      return `預估 ${dmg} 傷${liWet > 0 ? `(潮濕+${bonusPct}%)` : ''} · 全隊攻+2.5% · 潮濕+1`;
    }
    case 'li_spring_flash': {
      const liWet = owner.timedModifiers
        .filter((m) => m.type === 'wet')
        .reduce((s, m) => s + m.amount, 0);
      const dmg = Math.round(Math.round(owner.atk * 0.75) * (1 + liWet / 40));
      const bonusPct = Math.round(liWet * 2.5 * 10) / 10;
      return `預估 ${dmg} 傷${liWet > 0 ? `(潮濕+${bonusPct}%)` : ''} · 潮濕+2`;
    }
    case 'li_water_sleeve':
      return '消敵潮濕轉自身(2T) · 前 3 次受傷 -40%';
    case 'li_clear_spring':
      return '轉敵潮濕至自身(2T) · 增療+40%';
    case 'li_wave_stride': {
      const wet = owner.timedModifiers
        .filter((m) => m.type === 'wet')
        .reduce((s, m) => s + m.amount, 0);
      if (wet <= 0) return '自身目前無潮濕層數';
      const speedRoom = Math.max(0, 36 - owner.baseSpeed);
      const speedGain = Math.min(wet, speedRoom);
      const overflow = Math.max(0, wet - speedGain);
      const parts: string[] = [];
      if (speedGain > 0) parts.push(`速 +${speedGain}`);
      if (overflow > 0) parts.push(`增療 +${overflow * 5}%(2T)`);
      return `消 ${wet} 層潮濕 · ${parts.join(' · ')}`;
    }
    case 'li_azure_silver_blade': {
      const liWet = owner.timedModifiers
        .filter((m) => m.type === 'wet')
        .reduce((s, m) => s + m.amount, 0);
      const dmg = Math.round(Math.round(owner.atk * 2.8) * (1 + liWet / 40));
      const bonusPct = Math.round(liWet * 2.5 * 10) / 10;
      return `全體 ${dmg} 傷${liWet > 0 ? `(潮濕+${bonusPct}%)` : ''} · 各附 3 層潮濕`;
    }
    case 'karma_blood_debt': {
      const t = allyTarget ?? owner;
      const mult = getKarmaClimateMultiplier(climate);
      const multTag = mult !== 1 ? `(${Math.round(mult * 100)}%)` : '';
      if (t.id === owner.id) return '需有存活隊友方可附加';
      const bonus = Math.round(t.lastCardDamageTaken * 1.4 * mult);
      return t.lastCardDamageTaken > 0
        ? `為 ${t.name} 下擊附 +${bonus} 傷${multTag}`
        : `${t.name} 尚未受敵卡牌傷${multTag}`;
    }
    case 'karma_eye_for_eye':
      return `反咒印記 (${owner.karmaEyeForEyeCharges}→${owner.karmaEyeForEyeCharges + 1}層)`;
    case 'karma_curse_ritual': {
      const t = allyTarget ?? owner;
      const mult = getKarmaClimateMultiplier(climate);
      if (t.id === owner.id) return '需有存活隊友方可施放';
      const missing = Math.max(0, t.maxHp - t.hp);
      const pct = +(17 * mult).toFixed(1);
      return `為 ${t.name} 回 ${Math.round(missing * 0.17 * mult)} 命(${pct}%) · 易傷+1.5%`;
    }
    case 'karma_ominous_bones': {
      const t = allyTarget ?? owner;
      const mult = getKarmaClimateMultiplier(climate);
      const armorGain = Math.max(1, Math.round(9 * mult));
      const atkPct = Math.round(9 * mult * 10) / 10;
      return t.id === owner.id
        ? '需有存活隊友方可賦予'
        : `${t.name} +${armorGain}甲(至受擊) · +${atkPct}%攻(至出牌)`;
    }
    case 'karma_evil_god_descent': {
      const t = allyTarget ?? owner;
      const mult = getKarmaClimateMultiplier(climate);
      const pct = Math.round(2 * mult * 10) / 10;
      return t.id === owner.id
        ? '需有存活隊友方可降臨'
        : `${t.name} 2回合附敵 ${pct}% 最大命 · 封牌3次`;
    }
    case 'manas_forest_guide': {
      const t = allyTarget ?? owner;
      const cycle = owner.manasForestGuideUses % 5;
      const mult = (10 - cycle) / 10;
      const pct = Math.round(mult * 100);
      if (t.hp >= t.maxHp) {
        const barrier = Math.max(1, Math.round(t.maxHp * 0.15 * mult * 0.5));
        return `${t.name} 滿血→+${barrier}屏障(2T) · ${pct}%效`;
      }
      const missing = Math.max(0, t.maxHp - t.hp);
      const heal = Math.round(missing * 0.15 * mult);
      return `${t.name} 回 ${heal} 命（${pct}%效 · 第${cycle + 1}/5次）`;
    }
    case 'manas_along_stream': {
      const t = allyTarget ?? owner;
      const cycle = owner.manasStreamUses % 5;
      const mult = (10 - cycle) / 10;
      const pct = Math.round(mult * 100);
      const armorGain = Math.max(1, Math.round(12 * mult));
      if (t.hp >= t.maxHp) {
        const barrier = Math.max(1, Math.round(t.maxHp * 0.07 * mult * 0.5));
        return `全隊回7%(${t.name}滿血+${barrier}屏障) · +${armorGain}甲 · 敵潮濕+3`;
      }
      const missing = Math.max(0, t.maxHp - t.hp);
      const heal = Math.round(missing * 0.07 * mult);
      return `全隊回7%(${t.name}+${heal}) · +${armorGain}甲(${pct}%效) · 敵潮濕+3`;
    }
    case 'manas_white_blossom': {
      const t = allyTarget ?? owner;
      const isRain = climate ? isRainClimate(climate) : false;
      if (climate) {
        if (isRain) {
          if (t.hp >= t.maxHp) {
            const barrier = Math.max(1, Math.round(t.maxHp * 0.13 * 0.5));
            return `降雨：${t.name} 滿血→+${barrier}屏障(2T)`;
          }
          const heal = Math.round((t.maxHp - t.hp) * 0.13);
          return `降雨：${t.name} 回復 ${heal} 命`;
        }
        return `非降雨：賦予 ${t.name}「生機」6%/T (2T)`;
      }
      const heal = Math.round(Math.max(0, t.maxHp - t.hp) * 0.13);
      return `目標 ${t.name}：降雨回 ${heal} 命 · 非降雨附「生機」2T`;
    }
    case 'manas_fallen_leaves': {
      const t = allyTarget ?? owner;
      return `目標 ${t.name}：2回合受療 +25%`;
    }
    case 'manas_seed_of_hope': {
      const t = allyTarget ?? owner;
      return `目標 ${t.name}：下回合免疫負面效果`;
    }
    case 'manas_forest_breeze':
      return '2回合內出牌互療 5.5%（滿血50%轉屏障）';
    case 'lus_silver_omen': {
      const members =
        teamMembers && teamMembers.length > 0
          ? teamMembers.filter((m) => !m.benched)
          : allyTarget && allyTarget.id !== owner.id
            ? [owner, allyTarget]
            : [owner];
      const totalCur = members.reduce((s, m) => s + Math.max(0, m.hp), 0);
      const totalMax = members.reduce((s, m) => s + Math.max(0, m.maxHp), 0);
      const ratio = totalMax > 0 ? totalCur / totalMax : 0;
      const fullMoonMult = climate && isFullMoon(climate) ? 1.25 : 1;
      const rainMult = climate && isRainClimate(climate) ? 0.5 : 1;
      const scale =
        Math.round((1 + owner.lushadelaMoonBoostCount * 0.8) * fullMoonMult * rainMult * 1000) / 1000;
      const pctText = `${Math.round(scale * 100 * 10) / 10}%`;
      const modNote =
        fullMoonMult > 1 && rainMult < 1
          ? '(滿月·降雨50%)'
          : fullMoonMult > 1
            ? '(滿月)'
            : rainMult < 1
              ? '(降雨50%)'
              : '';
      const scaleTag = scale !== 1 || modNote ? ` ×${pctText}${modNote}` : '';
      if (ratio > 0.66) {
        const dmg = Math.max(15, Math.round(opponent.hp * 0.065 * scale));
        return `冷月輝斬${scaleTag} · 對 ${opponent.name} ${dmg} 傷`;
      }
      if (ratio >= 0.33) {
        const dmg = Math.max(15, Math.round(opponent.maxHp * 0.04 * scale));
        const slow = Math.round(2 * scale * 100) / 100;
        const curColdMoonSlow = opponent.timedModifiers
          .filter((m) => m.type === 'speed_debuff' && m.label === '冷月凝寒')
          .reduce((sum, m) => sum + m.amount, 0);
        const effectiveSlow = Math.max(0, Math.round(Math.min(slow, 6 - curColdMoonSlow) * 100) / 100);
        const selfHealPct = Math.round(3 * fullMoonMult * rainMult * 100) / 100;
        return effectiveSlow <= 0
          ? `冷月凝寒${scaleTag} · 全敵 ${dmg} 傷 / 滿限回自 ${selfHealPct}%`
          : `冷月凝寒${scaleTag} · 全敵 ${dmg} 傷 / -${effectiveSlow}速`;
      }
      const heal = Math.round(Math.max(0, owner.maxHp - owner.hp) * 0.17 * scale);
      const armor = Math.round(15 * scale);
      return `冷月庇佑${scaleTag} · 自回${heal} / +${armor}甲+屏障`;
    }
    case 'lus_moon_offering': {
      const nextBoostPct = (owner.lushadelaMoonBoostCount + 1) * 80;
      return `下次冷月效果 +80%（累積 +${nextBoostPct}%）`;
    }
    case 'lus_gaze_fate': {
      const omenCount = owner.hand.filter((c) => c.defId === 'lus_silver_omen').length;
      return omenCount > 0
        ? `棄 ${omenCount} 張銀輝預兆 → 換 ${omenCount} 張祭月奉神`
        : '手無銀輝預兆 → 補 2 張銀輝預兆';
    }
    case 'lus_gentle_light': {
      const offerCount = owner.hand.filter((c) => c.defId === 'lus_moon_offering').length;
      return offerCount > 0
        ? `棄 ${offerCount} 張祭月奉神 → 換 ${offerCount} 張銀輝預兆`
        : '手無祭月奉神 → 補 2 張祭月奉神';
    }
    case 'lus_moon_emerges':
      if (climate && isNightClimate(climate)) {
        return '黑夜轉「滿月」鎖定 · 再動 +1';
      }
      if (climate && isDayClimate(climate)) {
        return '白晝轉「黑夜」· 再動 +1';
      }
      return '黑夜鎖滿月 · 白晝轉黑夜 · 再動+1';
    case 'lus_moon_prayer': {
      const isRain = Boolean(climate && isRainClimate(climate));
      const isFull = Boolean(climate && isFullMoon(climate));
      if (isRain && isFull) {
        return '本回合每次出牌觸發冷月（滿月+降雨 50%效）';
      }
      if (isRain) {
        return '本回合每次出牌觸發冷月（降雨減半 40%效）';
      }
      return isFull
        ? '本回合每次出牌觸發冷月（滿月加成 100%效）'
        : '本回合每次出牌觸發冷月（80%效）';
    }
    case 'ailan_death_price': {
      const selfCost = Math.max(1, Math.round(owner.maxHp / 2));
      const nextErosion = owner.ailanDeathErosionStacks + 2;
      const livingMate = (teamMembers ?? []).find(
        (m) => m.id !== owner.id && m.hp > 0 && !m.isSummon
      );
      if (livingMate) {
        const mateMissing = Math.max(0, livingMate.maxHp - livingMate.hp);
        const healAmt = Math.round(mateMissing * ((nextErosion * 3) / 100));
        const atkBoostPct = +(nextErosion * 2.5).toFixed(1);
        if (difficulty === 'simple') {
          return `扣 ${selfCost} 命 · 侵蝕→${nextErosion} · 友下擊+${atkBoostPct}%`;
        }
        return `扣 ${selfCost} 命 · 侵蝕→${nextErosion} · 友回${healAmt}/下擊+${atkBoostPct}%`;
      }
      return `扣減 ${selfCost} 生命 · 死亡侵蝕 +2 (共 ${nextErosion} 層)`;
    }
    case 'ailan_styx_crossing': {
      const nextOppStacks =
        opponent.charId === 'ailan'
          ? opponent.ailanDeathErosionStacks + 1
          : `${opponent.ailanDeathErosionStacks + 1}/8`;
      return `自損 ${owner.hp} 命 · ${opponent.name} 死亡侵蝕→${nextOppStacks}`;
    }
    case 'ailan_reincarnation':
      return owner.ailanNextReviveReincarnation
        ? '已就緒：下次復活獲得 2 層死亡侵蝕'
        : '下次復活時改為獲得 2 層死亡侵蝕';
    case 'ailan_iron_coffin':
      return owner.ailanNextReviveCoffin
        ? '已就緒：2T復活並全體附1層侵蝕'
        : '下次復活需2T · 復活時全敵+1層侵蝕';
    case 'ailan_revival_seal': {
      const curStacks = owner.ailanDeathErosionStacks;
      const reviveGain = Math.floor(curStacks / 2);
      return curStacks > 0
        ? `消耗 ${curStacks} 層死亡侵蝕 → 重生次數 +${reviveGain}`
        : '目前無死亡侵蝕層數可消耗';
    }
    case 'ailan_daylily_realm':
      return owner.ailanDaylilyPrimed
        ? '已就緒：下次死亡全敵+1層侵蝕並禁錮 1 名對手'
        : '下次死亡全敵+1層侵蝕並禁錮 1 名對手至復活';
    case 'celesa_tactics_rally': {
      const nextTactics = Math.min(10, owner.celesaTacticsStacks + 3);
      return `戰術 ${owner.celesaTacticsStacks}→${nextTactics}/10（攻+${nextTactics * 4}%）`;
    }
    case 'celesa_legion_strike': {
      const t = owner.celesaTacticsStacks;
      if (t >= 7) return `戰術 ${t}（≥7）→ 耗7層召喚「究極兵器」（滿3隻可替換或回滿）`;
      if (t >= 5) return `戰術 ${t}（5~6）→ 耗5層召喚「機動戰車」（滿3隻可替換或回滿）`;
      if (t >= 2) return `戰術 ${t}（2~4）→ 耗2層召喚「自動機槍塔」（滿3隻可回滿）`;
      return `目前戰術 ${t}/10（不足 2 層，無法召喚）`;
    }
    case 'celesa_emergency_repair':
      return owner.celesaTacticsStacks >= 2
        ? '耗 2 戰術 → 場上全召喚物回 40% 生命'
        : `目前戰術 ${owner.celesaTacticsStacks}/10（不足 2 層）`;
    case 'celesa_cover_retreat':
      return '引爆全召喚物 · 每隻獲 3 次 75% 減傷';
    case 'celesa_beacon_fire':
      return '召喚機槍塔＋機動戰車＋究極兵器（下回合啟動）';
    case 'summon_mg_strafe':
      return `敵先鋒 6 × ${owner.atk} 傷（計 ${owner.atk * 6}）`;
    case 'summon_mortar_fire':
      return `直擊敵後排 ${owner.atk} 傷（不連累先鋒）`;
    case 'summon_suppress_fire': {
      const hit = Math.max(1, Math.round(owner.atk / 10));
      return `敵先鋒 6 × ${hit} 傷（計 ${hit * 6}）`;
    }
    case 'summon_t75_mg': {
      const hit = Math.max(1, Math.round(owner.atk / 12));
      return `敵先鋒 8 × ${hit} 傷（計 ${hit * 8}）`;
    }
    case 'summon_high_artillery':
      return `直擊敵後排 ${owner.atk} 傷（不連累先鋒）`;
    case 'summon_self_destruct':
      return `對全敵造成 ${Math.round(owner.maxHp / 2)} 傷並自毀消失`;
    case 'ine_opening': {
      const dmg = Math.max(1, Math.round(owner.atk / 5));
      const heal = Math.round(owner.maxHp / 10);
      return `預估 ${dmg} 傷 · 回 ${heal} 命 · 獲得「起手」（下張突刺×2）`;
    }
    case 'ine_thrust': {
      const hasOpening = (owner.ineOpeningStacks ?? 0) > 0;
      const dmg = Math.max(1, Math.round(owner.atk * (hasOpening ? 2 : 1)));
      return hasOpening ? `起手×2：${dmg} 傷 · 本回速+3 · 獲得「入陣」` : `預估 ${dmg} 傷（有起手→2×）`;
    }
    case 'ine_uppercut': {
      const hasIntoArray = (owner.ineIntoArrayStacks ?? 0) > 0;
      const dmg = Math.max(1, Math.round(owner.atk * (hasIntoArray ? 4 : 1)));
      return hasIntoArray ? `入陣×4：${dmg} 傷 · 流星(2T) · 25%失手` : `預估 ${dmg} 傷（有入陣→4×）`;
    }
    case 'ine_starbreaker': {
      const hasMeteor = (owner.ineMeteorRounds ?? 0) > 0;
      const dmg = Math.max(1, Math.round(owner.atk * (hasMeteor ? 8 : 1)));
      return hasMeteor ? `流星×8：${dmg} 傷 · 移除所有效果` : `預估 ${dmg} 傷（有流星→8×）`;
    }
    case 'luo_grope': {
      const heal = Math.round(owner.maxHp * 0.12);
      const dmg = Math.round(owner.maxHp * 0.1);
      const mult = owner.luoDoubleGuessNext ? 2 : 1;
      return `猜對回 ${heal * mult} 命 / 傷前鋒 ${dmg * mult}`;
    }
    case 'luo_point': {
      const barrier = Math.round(owner.maxHp * 0.12);
      const mult = owner.luoDoubleGuessNext ? 2 : 1;
      return `猜對 +${barrier * mult} 屏障 / 降敵副將傷 (2T)`;
    }
    case 'luo_clear_mirror':
      return '猜對下回免費換位 · 下次猜對雙倍';
    case 'luo_delusion':
      return `接下來 ${4} 次出牌強制猜對`;
    case 'nit_triangle_tomb': {
      const dbl = owner.nitonaNextTombDoubleDuration ? '2回合' : '本回合';
      const sealCount = opponent.hand.length <= 2 ? 1 : 2;
      return `封 ${sealCount} 張(${dbl}) · 扣 15% 日光能量`;
    }
    case 'nit_sacred_coffin': {
      const tombCount = owner.hand.filter((c) => c.defId === 'nit_triangle_tomb').length;
      return tombCount > 0
        ? `移走 ${tombCount} 張三角陵墓 · 下次陵墓×2T · 不扣日光`
        : '手牌無三角陵墓 · 改為回復 15% 日光能量';
    }
    case 'nit_ghost_burial': {
      const mate = (teamMembers ?? []).find(
        (m) => m.id !== owner.id && m.hp > 0 && !m.isSummon
      );
      const unsealed = mate
        ? mate.hand.filter((c) => !(c.pyramidSealedRounds && c.pyramidSealedRounds > 0)).length
        : 0;
      return mate
        ? `可選封 ${mate.name} 0～${unsealed} 張（每張回 10%＋隊友 10% 已損命）`
        : '無存活隊友（封印 0 張 · 回 0%）';
    }
    case 'nit_sun_blessing':
      if (isRainClimate(climate)) {
        return '降雨氣候中：打出後不生效';
      }
      return owner.nitonaSunBlessingActive
        ? '已啟動 · 本回合每有人出牌回 2% 日光能量'
        : '本回合每有人出牌回 2% 日光能量';
    case 'nit_entomb':
      return '立即回 10% 日光 · 下回合隨機封場上 8 張牌';
    case 'dai_charge':
      return '護甲 +10 (1T) · 並填入「＃」';
    case 'dai_gear_slash':
      return `造成 ${Math.round(owner.atk)} 傷 · 並填入「＊」`;
    case 'dai_drive_core': {
      const healAmt = Math.max(1, Math.round((owner.maxHp * 12) / 100));
      return `自回 ${healAmt} 命 · 並填入「＆」`;
    }
    case 'dai_omni_part':
      return '填入「！」（視同 ＃ / ＊ / ＆）';
    case 'dai_signal_flood':
      return '1 回合內自身套用全部電容符號效果';
    case 'va_conservation_arrow': {
      const orderStacks = owner.vaOrderEnergy ?? 0;
      const consume = Math.min(3, orderStacks);
      const hits = 1 + consume;
      const perHit = Math.max(1, Math.round(owner.atk * 0.45));
      return `耗秩序 ${consume}/${orderStacks} → ${hits}×${perHit} 傷（計 ${hits * perHit}）`;
    }
    case 'va_heaven_earth':
      return '全敵速 -2 (2T) · 自獲 15 護甲 (2T)';
    case 'va_origin_law': {
      const orderStacks = owner.vaOrderEnergy ?? 0;
      const consume = Math.min(3, orderStacks);
      const times = 1 + consume;
      const perHeal = Math.max(1, Math.round(owner.atk * 0.55));
      return `耗秩序 ${consume}/${orderStacks} → 回血 ${times}×${perHeal}（計 ${times * perHeal}）`;
    }
    case 'va_otherworld_blessing': {
      const cur = owner.vaAnastasiaGuardCharges ?? 0;
      const rounds = owner.vaAnastasiaGuardRounds ?? 0;
      return `下 3 次 V＆A 共擔傷害 (現 ${cur} 次${rounds > 0 ? ` · ${rounds}T` : ''}) · 限 2T`;
    }
    case 'va_chaos_transform':
      return (owner.anastasiaHp ?? 0) > 0
        ? '不耗次數切換至 Anastasia（反世界出牌）'
        : 'Anastasia 已陣亡，無法切換';
    case 'va_turbulent_scout': {
      const anaMult = getAnastasiaClimateMultiplier(climate);
      const chaosStacks = owner.vaChaosEnergy ?? 0;
      const consume = Math.min(3, chaosStacks);
      const hits = 1 + consume;
      const perHit = Math.max(1, Math.round(owner.atk * 0.75 * anaMult));
      return `耗渾沌 ${consume}/${chaosStacks} → 反世界 ${hits}×${perHit} 傷（計 ${hits * perHit}）`;
    }
    case 'va_chaos_truth': {
      const anaMult = getAnastasiaClimateMultiplier(climate);
      const vHp = owner.vivianHp ?? 0;
      const aHp = owner.anastasiaHp ?? 0;
      if (vHp <= 0 || aHp <= 0) {
        return '雙生一方陣亡 · 此牌無法作用';
      }
      const diff = vHp - aHp;
      return diff >= 0
        ? `A 較低：回補 ${Math.round((diff / 2) * anaMult)} 點（V${vHp} / A${aHp}）`
        : `V 較低：互換為 V${aHp} / A${vHp}`;
    }
    case 'va_otherworld_support': {
      const anaMult = getAnastasiaClimateMultiplier(climate);
      const targetMate =
        allyTarget && allyTarget.hp > 0 && !allyTarget.isSummon
          ? allyTarget
          : owner;
      const targetLabel = targetMate.id === owner.id ? '自身' : ` ${targetMate.name}`;
      return `恢復反世界${targetLabel} 37.5% 已損生命${anaMult > 1 ? '（黑夜 +20%）' : ''}`;
    }
    case 'va_heaven_chaos_ruin': {
      const anaMult = getAnastasiaClimateMultiplier(climate);
      const chaosStacks = owner.vaChaosEnergy ?? 0;
      const consume = Math.min(3, chaosStacks);
      const atkGain = Math.max(1, Math.round((5 + consume * 5) * anaMult));
      return `耗渾沌 ${consume}/${chaosStacks} → 後 2 次出牌攻 +${atkGain}`;
    }
    case 'va_order_return':
      return (owner.vivianHp ?? 0) > 0
        ? '不耗次數切換至 Vivian（正戰場出牌）'
        : 'Vivian 已陣亡，無法切換';
    case 'author_smile':
      return `50% 機率好心情 +4%（現 ${owner.authorMood ?? 0}%）`;
    case 'author_laugh':
      return `25% 機率好心情 +8%（現 ${owner.authorMood ?? 0}%）`;
    case 'author_rocking_horse':
      return `必定獲得好心情 +14%（現 ${owner.authorMood ?? 0}%）`;
    default:
      return null;
  }
}

export const CardView: React.FC<CardViewProps> = ({
  card,
  owner,
  opponent,
  allyTarget,
  eternalTarget,
  teamMembers,
  climate,
  descriptionMode = 'detailed',
  difficulty = 'normal',
  isInteractive,
  isHidden = false,
  isDiscardMode = false,
  isDiscardSelected = false,
  shortcutNumber,
  onPlay,
}) => {
  const isConcise = descriptionMode === 'concise';
  const style = CATEGORY_STYLE[card.category];
  const colorTheme = card.colorTheme ? COLOR_THEME_STYLE[card.colorTheme] : null;
  const Icon = style.Icon;
  const estimate = isConcise
    ? null
    : getDynamicEstimate(
        card,
        owner,
        opponent,
        allyTarget,
        eternalTarget,
        climate,
        teamMembers,
        difficulty
      );

  if (isHidden) {
    return (
      <div
        className="relative w-32 h-44 sm:w-36 sm:h-48 rounded-lg overflow-hidden border border-[#D4A853]/35 bg-[#121620] shadow-md select-none shrink-0"
        aria-label="對手蓋牌"
      >
        <img
          src={CARD_BACK_URL}
          alt="卡牌背面"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14]/60 via-transparent to-[#0B0E14]/30" />
      </div>
    );
  }

  const pyramidSealedRounds = card.pyramidSealedRounds ?? 0;
  const isPyramidSealed = pyramidSealedRounds > 0;
  const isBlockedByPyramidHere =
    isPyramidSealed && (isDiscardMode || card.defId !== 'idy_white_shadow');
  const effectiveInteractive = isInteractive && !isBlockedByPyramidHere;

  const isLuoFaceDown =
    !owner.isSummon && owner.charId === 'luoluowei' && card.defId !== 'luo_delusion';

  if (isLuoFaceDown) {
    const discardHighlight = effectiveInteractive && isDiscardMode;
    const hasDelusion = (owner.luoDelusionCharges ?? 0) > 0;
    const hasDouble = Boolean(owner.luoDoubleGuessNext);
    return (
      <button
        type="button"
        disabled={!effectiveInteractive}
        onClick={onPlay}
        aria-label={
          isBlockedByPyramidHere
            ? '金字塔封印手牌（無法打出或丟棄）'
            : discardHighlight
              ? '丟棄背面手牌'
              : '選擇背面手牌進行猜測'
        }
        title={
          isBlockedByPyramidHere
            ? `金字塔封印中（剩 ${pyramidSealedRounds} 回合）：無法打出也無法丟棄`
            : discardHighlight
              ? isConcise
                ? '點擊丟棄背面手牌，獲得護甲與速度提升'
                : '點擊丟棄背面手牌（消耗 1 次出牌機會，獲得 15 護甲持續 2 回合）'
              : hasDelusion
                ? '妄想成真生效中：點擊選擇並指定猜測牌面（強制判定猜對）'
                : '心盲妄想：背面朝上，點擊選定後猜測牌面'
        }
        className={`group relative flex flex-col justify-between text-left w-36 h-48 sm:w-40 sm:h-52 rounded-lg overflow-hidden border transition-all duration-150 ease-out shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A853] ${
          isBlockedByPyramidHere
            ? 'border-2 border-[#F59E0B]/85 ring-2 ring-[#F59E0B]/35 opacity-75 cursor-not-allowed'
            : effectiveInteractive
              ? discardHighlight
                ? isDiscardSelected
                  ? 'border-2 border-[#E11D48] ring-4 ring-[#F43F5E]/60 -translate-y-2 shadow-2xl cursor-pointer'
                  : 'border-2 border-dashed border-[#E11D48] ring-2 ring-[#E11D48]/35 shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl active:translate-y-0'
                : 'border-[#94A3B8]/80 shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#E2E8F0] active:translate-y-0'
              : 'border-[#64748B]/40 opacity-65 cursor-not-allowed'
        } bg-[#111520]`}
      >
        <img
          src={CARD_BACK_URL}
          alt="背面手牌"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-85 transition-transform duration-300 group-hover:scale-105"
        />
        <div
          className={`absolute inset-0 ${
            isPyramidSealed
              ? 'bg-gradient-to-t from-[#1A1308]/95 via-[#2B1F0B]/55 to-[#1A1308]/80'
              : 'bg-gradient-to-t from-[#090B11]/95 via-[#0B0E16]/50 to-[#0B0E16]/75'
          }`}
        />

        <div className="relative z-10 flex items-center justify-between gap-1 p-2.5 sm:p-3">
          <span
            className={`text-[11px] font-bold px-1.5 py-0.5 rounded border whitespace-nowrap ${
              isBlockedByPyramidHere
                ? 'bg-[#78350F]/90 border-[#FBBF24]/80 text-[#FEF3C7]'
                : discardHighlight
                  ? 'bg-[#881337]/90 border-[#FDA4AF]/70 text-[#FFE4E6]'
                  : hasDelusion
                    ? 'bg-[#4C1D95]/90 border-[#C4B5FD]/70 text-[#EDE9FE]'
                    : 'bg-[#0B0E16]/85 border-white/20 text-[#E2E8F0]'
            }`}
          >
            {isBlockedByPyramidHere
              ? `金字塔封印 ${pyramidSealedRounds}T`
              : discardHighlight
                ? isConcise
                  ? '棄牌獲甲'
                  : '棄牌 +15甲'
                : hasDelusion
                  ? '妄想必中'
                  : '背面手牌'}
          </span>
          {shortcutNumber !== undefined && effectiveInteractive && !discardHighlight && (
            <span className="font-mono-num text-[10px] text-[#E2E8F0] border border-white/25 bg-[#0B0E16]/80 rounded px-1 leading-tight">
              {shortcutNumber}
            </span>
          )}
        </div>

        <div className="relative z-10 p-2.5 sm:p-3 pt-0 space-y-1">
          <div className="font-display font-bold text-sm text-[#F4F1EA]">
            {isBlockedByPyramidHere ? '已封入金字塔' : discardHighlight ? '丟棄此牌' : '未知牌面'}
          </div>
          <p className="text-[11px] leading-snug text-[#CBD5E1]">
            {isBlockedByPyramidHere
              ? '無法打出也無法丟棄（持續至效果結束）'
              : discardHighlight
                ? isConcise
                  ? '棄牌後獲得護甲並提升速度'
                  : '耗1次 · 獲 15 護甲(2T)'
                : hasDelusion
                  ? `強制變成猜測結果${hasDouble ? '（且雙倍）' : ''}`
                  : `點擊選定並猜測牌名${hasDouble ? (isConcise ? '（下次雙倍）' : '（下次×2）') : ''}`}
          </p>
        </div>
      </button>
    );
  }

  const discardHighlight = effectiveInteractive && isDiscardMode;
  const cardSurfaceClass = isBlockedByPyramidHere
    ? 'bg-[#2B2214]/90 text-[#FDE68A] border-2 border-[#F59E0B]/80 ring-1 ring-[#F59E0B]/35 opacity-80 cursor-not-allowed'
    : colorTheme
      ? effectiveInteractive
        ? discardHighlight
          ? isDiscardSelected
            ? `${colorTheme.activeCard} -translate-y-2 border-2 border-[#E11D48] ring-4 ring-[#F43F5E]/60`
            : `${colorTheme.activeCard} border-2 border-dashed !border-[#E11D48] ring-2 ring-[#E11D48]/35`
          : colorTheme.activeCard
        : colorTheme.inactiveCard
      : effectiveInteractive
        ? discardHighlight
          ? isDiscardSelected
            ? 'bg-[#FFE4E6] text-[#14171F] -translate-y-2 border-2 border-[#E11D48] ring-4 ring-[#F43F5E]/60 shadow-2xl cursor-pointer'
            : 'bg-[#FFF1F2] text-[#14171F] border-2 border-dashed border-[#E11D48] ring-2 ring-[#E11D48]/35 shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl active:translate-y-0'
          : 'bg-[#F4F1EA] text-[#14171F] border-[#D4A853]/70 shadow-lg cursor-pointer hover:-translate-y-2 hover:shadow-2xl hover:border-[#C83E37] active:translate-y-0'
        : 'bg-[#E5E0D5]/80 text-[#2B303A] border-[#9CA3AF]/30 opacity-60 cursor-not-allowed';

  const conciseText = getConciseCardSummary(card);
  const displayedTrait = isConcise ? stripNumericDescriptions(card.traitLabel) : card.traitLabel;
  const displayedBody = isConcise ? conciseText : card.summary;
  const conciseBottom = isConcise
    ? getConciseBottomLabel(card, owner, discardHighlight, isDiscardSelected, difficulty)
    : null;

  return (
    <button
      type="button"
      disabled={!effectiveInteractive}
      onClick={onPlay}
      title={
        isBlockedByPyramidHere
          ? `金字塔封印中（剩 ${pyramidSealedRounds} 回合）：無法打出也無法丟棄`
          : discardHighlight
            ? isConcise
              ? `點擊丟棄「${card.name}」`
              : `點擊丟棄「${card.name}」（消耗 1 次出牌機會）`
            : isConcise
              ? conciseText
              : card.description
      }
      className={`group relative flex flex-col justify-between text-left w-36 h-48 sm:w-40 sm:h-52 phone-landscape:w-32 phone-landscape:h-32 rounded-lg overflow-hidden border transition-all duration-150 ease-out shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A853] ${cardSurfaceClass}`}
    >
      {/* Top category accent stripe */}
      <div
        className={`h-1.5 phone-landscape:h-1 w-full ${
          isPyramidSealed
            ? 'bg-[#F59E0B]'
            : discardHighlight
              ? 'bg-[#E11D48]'
              : colorTheme
                ? colorTheme.accentBar
                : style.accentBar
        } shrink-0`}
      />

      <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-3 phone-landscape:p-1.5 gap-1.5 phone-landscape:gap-0.5 min-h-0">
        {/* Header: top-left capacitor symbol (if any) + category + shortcut key */}
        <div>
          <div className="flex items-center justify-between gap-1 text-[11px] phone-landscape:text-[10px] font-medium mb-1 phone-landscape:mb-0.5">
            <span
              className={`inline-flex items-center gap-1 min-w-0 ${
                isBlockedByPyramidHere
                  ? 'text-[#FBBF24]'
                  : discardHighlight
                    ? 'text-[#BE123C]'
                    : colorTheme
                      ? colorTheme.labelColor
                      : style.labelColor
              } whitespace-nowrap`}
            >
              {card.capacitorSymbol && (
                <span
                  aria-label={`電容符號 ${card.capacitorSymbol}`}
                  className={`inline-flex items-center justify-center w-4 h-4 rounded text-[11px] font-black font-mono-num border shadow-sm shrink-0 ${
                    card.capacitorSymbol === '#'
                      ? 'bg-[#0284C7] text-white border-[#7DD3FC]'
                      : card.capacitorSymbol === '*'
                        ? 'bg-[#DC2626] text-white border-[#FCA5A5]'
                        : card.capacitorSymbol === '&'
                          ? 'bg-[#059669] text-white border-[#6EE7B7]'
                          : 'bg-[#7C3AED] text-[#FDE68A] border-[#DDD6FE]'
                  }`}
                >
                  {card.capacitorSymbol}
                </span>
              )}
              <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {style.label}
                {displayedTrait ? ` · ${displayedTrait}` : ''}
              </span>
            </span>
            {shortcutNumber !== undefined && effectiveInteractive && !discardHighlight && (
              <span className="font-mono-num text-[10px] text-[#525866] border border-[#CBD5E1] bg-white/70 rounded px-1 leading-tight shrink-0">
                {shortcutNumber}
              </span>
            )}
            {isPyramidSealed && (
              <span className="font-mono-num text-[10px] font-bold rounded px-1 leading-tight whitespace-nowrap text-[#FEF3C7] bg-[#92400E] border border-[#F59E0B]">
                金字塔{pyramidSealedRounds}T
              </span>
            )}
            {!isPyramidSealed && discardHighlight && (
              <span
                className={`text-[10px] font-bold rounded px-1 leading-tight whitespace-nowrap ${
                  isDiscardSelected
                    ? 'text-white bg-[#E11D48] border border-[#BE123C]'
                    : 'text-[#BE123C] bg-[#FFE4E6] border border-[#FDA4AF]'
                }`}
              >
                {isDiscardSelected ? '已選' : '棄牌'}
              </span>
            )}
          </div>

          <h4
            className={`font-display font-bold text-sm sm:text-base phone-landscape:text-xs leading-snug phone-landscape:leading-tight tracking-tight truncate ${
              isBlockedByPyramidHere ? 'text-[#FEF3C7]' : 'text-[#111318]'
            }`}
          >
            {card.name}
          </h4>
        </div>

        {/* Rule summary (detailed or concise) */}
        <p
          className={`text-[11px] sm:text-xs phone-landscape:text-[10px] leading-relaxed phone-landscape:leading-snug line-clamp-3 phone-landscape:line-clamp-2 ${
            isBlockedByPyramidHere ? 'text-[#FDE68A]/85' : 'text-[#1F2937]'
          }`}
        >
          {displayedBody}
        </p>

        {/* Bottom dynamic estimate or discard cue */}
        <div className="pt-1.5 phone-landscape:pt-0.5 border-t border-[#14171F]/10 flex items-center justify-between gap-1 phone-landscape:text-[10px]">
          {isBlockedByPyramidHere ? (
            <span className="text-[11px] font-bold text-[#FBBF24] truncate">
              金字塔封印 · 禁出禁棄
            </span>
          ) : isPyramidSealed && card.defId === 'idy_white_shadow' ? (
            <span className="text-[11px] font-bold text-[#D97706] truncate">
              封印中 · 白影仍可施放
            </span>
          ) : isConcise ? (
            <span
              className={`text-[11px] font-bold truncate ${
                discardHighlight
                  ? 'text-[#BE123C]'
                  : colorTheme
                    ? colorTheme.estimateColor
                    : 'text-[#4B5563]'
              }`}
            >
              {conciseBottom}
            </span>
          ) : discardHighlight ? (
            <span className="text-[11px] font-bold text-[#BE123C] truncate">
              {owner.charId === 'karma'
                ? '點擊棄牌（消耗本次反擊）'
                : owner.charId === 'ine' && !owner.isSummon
                  ? isDiscardSelected
                    ? '已選入棄牌（可選第2張）'
                    : '看破：+1牌 · 50%不耗次數'
                  : owner.charId === 'celesa' && !owner.isSummon
                    ? '點擊棄牌 +2速 · 戰術+1'
                    : owner.charId === 'li' &&
                        (card.defId === 'li_water_sleeve' ||
                          card.defId === 'li_wave_stride' ||
                          card.defId === 'li_clear_spring')
                      ? '棄牌 +2速 · 補【瀑流斬】'
                      : '點擊棄牌 +2速（耗1次）'}
            </span>
          ) : estimate ? (
            <span
              className={`font-mono-num text-[11px] font-bold truncate ${
                colorTheme ? colorTheme.estimateColor : 'text-[#9F2B25]'
              }`}
            >
              {estimate}
            </span>
          ) : (
            <span className="text-[11px] font-medium text-[#4B5563] truncate">
              {card.description.slice(0, 16)}…
            </span>
          )}
        </div>
      </div>
    </button>
  );
};
