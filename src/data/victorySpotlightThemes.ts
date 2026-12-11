import type { CharacterId, FighterStance } from '../types/game';

export type VictoryAttributeFamily =
  | 'flame'
  | 'steel'
  | 'shadow'
  | 'holy'
  | 'hellfire'
  | 'sunset'
  | 'chrono'
  | 'water'
  | 'nature'
  | 'lunar'
  | 'ether'
  | 'prism';

export type VictoryParticleKind =
  | 'ember'
  | 'spark'
  | 'wisp'
  | 'ray'
  | 'petal'
  | 'droplet'
  | 'leaf'
  | 'star'
  | 'sand'
  | 'prism';

export interface VictoryAttributeTheme {
  family: VictoryAttributeFamily;
  attributeLabel: string;
  primaryColor: string;
  secondaryColor: string;
  rimGlowColor: string;
  backdropGradient: string;
  beamGradient: string;
  floorShadowGradient: string;
  particleKind: VictoryParticleKind;
}

const BASE_VICTORY_THEMES: Record<CharacterId, VictoryAttributeTheme> = {
  akatsuki: {
    family: 'flame',
    attributeLabel: '炎刃屬性 · 心合劍氣',
    primaryColor: '#EF4444',
    secondaryColor: '#FCA5A5',
    rimGlowColor: 'rgba(239, 68, 68, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 28%, rgba(185, 28, 28, 0.36) 0%, rgba(127, 29, 29, 0.22) 38%, rgba(7, 9, 14, 0.94) 80%)',
    beamGradient:
      'linear-gradient(122deg, transparent 15%, rgba(248, 113, 113, 0.24) 45%, rgba(254, 202, 202, 0.14) 52%, transparent 80%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(220, 38, 38, 0.42) 0%, rgba(153, 27, 27, 0.16) 52%, transparent 78%)',
    particleKind: 'ember',
  },
  sotetsu: {
    family: 'steel',
    attributeLabel: '鋼鐵屬性 · 不動蒼壁',
    primaryColor: '#3B82F6',
    secondaryColor: '#93C5FD',
    rimGlowColor: 'rgba(59, 130, 246, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 30%, rgba(37, 99, 235, 0.34) 0%, rgba(30, 58, 138, 0.22) 40%, rgba(6, 10, 18, 0.95) 82%)',
    beamGradient:
      'linear-gradient(110deg, transparent 20%, rgba(96, 165, 250, 0.24) 48%, rgba(219, 234, 254, 0.12) 55%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(59, 130, 246, 0.4) 0%, rgba(29, 78, 216, 0.15) 54%, transparent 78%)',
    particleKind: 'spark',
  },
  kagetsuki: {
    family: 'shadow',
    attributeLabel: '暗影屬性 · 幽月毒刃',
    primaryColor: '#A855F7',
    secondaryColor: '#34D399',
    rimGlowColor: 'rgba(168, 85, 247, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 24%, rgba(107, 33, 168, 0.36) 0%, rgba(16, 185, 129, 0.14) 42%, rgba(5, 6, 12, 0.96) 80%)',
    beamGradient:
      'linear-gradient(135deg, transparent 18%, rgba(192, 132, 252, 0.22) 44%, rgba(52, 211, 153, 0.12) 56%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(147, 51, 234, 0.38) 0%, rgba(6, 95, 70, 0.16) 55%, transparent 78%)',
    particleKind: 'wisp',
  },
  idiyas: {
    family: 'holy',
    attributeLabel: '聖光屬性 · 白銀守護',
    primaryColor: '#FACC15',
    secondaryColor: '#FEF9C3',
    rimGlowColor: 'rgba(250, 204, 21, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 22%, rgba(234, 179, 8, 0.34) 0%, rgba(254, 240, 138, 0.16) 36%, rgba(8, 10, 16, 0.94) 80%)',
    beamGradient:
      'linear-gradient(162deg, rgba(254, 249, 195, 0.26) 8%, rgba(250, 204, 21, 0.16) 38%, transparent 75%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(250, 204, 21, 0.38) 0%, rgba(202, 138, 4, 0.14) 54%, transparent 78%)',
    particleKind: 'ray',
  },
  endarat: {
    family: 'hellfire',
    attributeLabel: '冥焰屬性 · 闇騎煉獄',
    primaryColor: '#E11D48',
    secondaryColor: '#C084FC',
    rimGlowColor: 'rgba(225, 29, 72, 0.5)',
    backdropGradient:
      'radial-gradient(circle at 50% 62%, rgba(190, 18, 60, 0.38) 0%, rgba(88, 28, 135, 0.2) 42%, rgba(5, 5, 9, 0.96) 82%)',
    beamGradient:
      'linear-gradient(15deg, rgba(244, 63, 94, 0.28) 6%, rgba(168, 85, 247, 0.16) 40%, transparent 78%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(225, 29, 72, 0.48) 0%, rgba(126, 34, 206, 0.18) 56%, transparent 80%)',
    particleKind: 'ember',
  },
  calaway: {
    family: 'sunset',
    attributeLabel: '烈陽屬性 · 荒原槍火',
    primaryColor: '#F59E0B',
    secondaryColor: '#FDE68A',
    rimGlowColor: 'rgba(245, 158, 11, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 34%, rgba(217, 119, 6, 0.38) 0%, rgba(146, 64, 14, 0.22) 42%, rgba(9, 8, 12, 0.94) 82%)',
    beamGradient:
      'linear-gradient(115deg, transparent 14%, rgba(251, 191, 36, 0.26) 46%, rgba(254, 243, 199, 0.14) 54%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(245, 158, 11, 0.42) 0%, rgba(180, 83, 9, 0.18) 54%, transparent 78%)',
    particleKind: 'sand',
  },
  yuyuchen: {
    family: 'chrono',
    attributeLabel: '時空屬性 · 無窮象限',
    primaryColor: '#22D3EE',
    secondaryColor: '#E879F9',
    rimGlowColor: 'rgba(34, 211, 238, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 48% 28%, rgba(6, 182, 212, 0.32) 0%, rgba(168, 85, 247, 0.22) 44%, rgba(6, 9, 17, 0.95) 82%)',
    beamGradient:
      'linear-gradient(128deg, transparent 16%, rgba(34, 211, 238, 0.24) 44%, rgba(232, 121, 249, 0.16) 56%, transparent 84%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(6, 182, 212, 0.38) 0%, rgba(192, 38, 211, 0.16) 54%, transparent 78%)',
    particleKind: 'star',
  },
  shulk: {
    family: 'chrono',
    attributeLabel: '本源屬性 · 未來預視',
    primaryColor: '#38BDF8',
    secondaryColor: '#FBBF24',
    rimGlowColor: 'rgba(56, 189, 248, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 26%, rgba(14, 165, 233, 0.34) 0%, rgba(245, 158, 11, 0.16) 42%, rgba(6, 10, 18, 0.95) 82%)',
    beamGradient:
      'linear-gradient(140deg, transparent 16%, rgba(56, 189, 248, 0.25) 45%, rgba(251, 191, 36, 0.14) 54%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.4) 0%, rgba(217, 119, 6, 0.15) 54%, transparent 78%)',
    particleKind: 'star',
  },
  li: {
    family: 'water',
    attributeLabel: '流水屬性 · 江南碧海',
    primaryColor: '#06B6D4',
    secondaryColor: '#A5F3FC',
    rimGlowColor: 'rgba(6, 182, 212, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 30%, rgba(2, 132, 199, 0.36) 0%, rgba(13, 148, 136, 0.2) 42%, rgba(5, 11, 19, 0.95) 82%)',
    beamGradient:
      'linear-gradient(125deg, transparent 16%, rgba(103, 232, 249, 0.24) 46%, rgba(165, 243, 252, 0.12) 56%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(6, 182, 212, 0.4) 0%, rgba(14, 116, 144, 0.18) 54%, transparent 78%)',
    particleKind: 'droplet',
  },
  karma: {
    family: 'shadow',
    attributeLabel: '因果屬性 · 冥血惡咒',
    primaryColor: '#DC2626',
    secondaryColor: '#A855F7',
    rimGlowColor: 'rgba(220, 38, 38, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 32%, rgba(153, 27, 27, 0.38) 0%, rgba(88, 28, 135, 0.24) 42%, rgba(5, 4, 9, 0.96) 82%)',
    beamGradient:
      'linear-gradient(148deg, transparent 18%, rgba(220, 38, 38, 0.24) 46%, rgba(147, 51, 234, 0.16) 56%, transparent 84%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(185, 28, 28, 0.42) 0%, rgba(107, 33, 168, 0.18) 56%, transparent 80%)',
    particleKind: 'wisp',
  },
  manas: {
    family: 'nature',
    attributeLabel: '森靈屬性 · 生息翠風',
    primaryColor: '#22C55E',
    secondaryColor: '#A7F3D0',
    rimGlowColor: 'rgba(34, 197, 94, 0.45)',
    backdropGradient:
      'radial-gradient(circle at 50% 28%, rgba(22, 163, 74, 0.34) 0%, rgba(5, 150, 105, 0.2) 42%, rgba(5, 12, 10, 0.95) 82%)',
    beamGradient:
      'linear-gradient(155deg, rgba(167, 243, 208, 0.22) 10%, rgba(74, 222, 128, 0.18) 44%, transparent 78%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(34, 197, 94, 0.38) 0%, rgba(16, 185, 129, 0.16) 54%, transparent 78%)',
    particleKind: 'leaf',
  },
  lushadela: {
    family: 'lunar',
    attributeLabel: '銀月屬性 · 長明神諭',
    primaryColor: '#BAE6FD',
    secondaryColor: '#C084FC',
    rimGlowColor: 'rgba(186, 230, 253, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 24%, rgba(99, 102, 241, 0.34) 0%, rgba(56, 189, 248, 0.18) 40%, rgba(6, 8, 17, 0.95) 82%)',
    beamGradient:
      'linear-gradient(160deg, rgba(224, 242, 254, 0.24) 10%, rgba(192, 132, 252, 0.16) 44%, transparent 78%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(129, 140, 248, 0.38) 0%, rgba(56, 189, 248, 0.14) 54%, transparent 78%)',
    particleKind: 'star',
  },
  ailan: {
    family: 'ether',
    attributeLabel: '冥花屬性 · 日光幽蘭',
    primaryColor: '#E2E8F0',
    secondaryColor: '#94A3B8',
    rimGlowColor: 'rgba(226, 232, 240, 0.42)',
    backdropGradient:
      'radial-gradient(circle at 50% 28%, rgba(148, 163, 184, 0.28) 0%, rgba(51, 65, 85, 0.22) 42%, rgba(6, 7, 11, 0.96) 82%)',
    beamGradient:
      'linear-gradient(150deg, rgba(248, 250, 252, 0.2) 12%, rgba(148, 163, 184, 0.14) 44%, transparent 78%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(203, 213, 225, 0.32) 0%, rgba(71, 85, 105, 0.16) 54%, transparent 78%)',
    particleKind: 'petal',
  },
  celesa: {
    family: 'flame',
    attributeLabel: '烽火屬性 · 鋼鐵軍陣',
    primaryColor: '#F97316',
    secondaryColor: '#FDBA74',
    rimGlowColor: 'rgba(249, 115, 22, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 30%, rgba(220, 38, 38, 0.32) 0%, rgba(234, 88, 12, 0.22) 42%, rgba(9, 8, 11, 0.95) 82%)',
    beamGradient:
      'linear-gradient(118deg, transparent 15%, rgba(249, 115, 22, 0.24) 46%, rgba(254, 215, 170, 0.12) 55%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(234, 88, 12, 0.42) 0%, rgba(185, 28, 28, 0.16) 54%, transparent 78%)',
    particleKind: 'ember',
  },
  ine: {
    family: 'lunar',
    attributeLabel: '星芒屬性 · 皇家流光',
    primaryColor: '#38BDF8',
    secondaryColor: '#F472B6',
    rimGlowColor: 'rgba(56, 189, 248, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 26%, rgba(14, 165, 233, 0.32) 0%, rgba(236, 72, 153, 0.18) 42%, rgba(6, 9, 17, 0.95) 82%)',
    beamGradient:
      'linear-gradient(124deg, transparent 16%, rgba(125, 211, 252, 0.26) 46%, rgba(249, 168, 212, 0.14) 55%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(56, 189, 248, 0.38) 0%, rgba(236, 72, 153, 0.15) 54%, transparent 78%)',
    particleKind: 'star',
  },
  luoluowei: {
    family: 'ether',
    attributeLabel: '心鏡屬性 · 幻夢紫光',
    primaryColor: '#C084FC',
    secondaryColor: '#FDE047',
    rimGlowColor: 'rgba(192, 132, 252, 0.46)',
    backdropGradient:
      'radial-gradient(circle at 50% 28%, rgba(147, 51, 234, 0.34) 0%, rgba(234, 179, 8, 0.14) 44%, rgba(8, 7, 16, 0.95) 82%)',
    beamGradient:
      'linear-gradient(134deg, transparent 16%, rgba(192, 132, 252, 0.24) 45%, rgba(253, 224, 71, 0.14) 55%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(168, 85, 247, 0.4) 0%, rgba(234, 179, 8, 0.14) 54%, transparent 78%)',
    particleKind: 'petal',
  },
  nitona: {
    family: 'holy',
    attributeLabel: '曜日屬性 · 黃金聖砂',
    primaryColor: '#F59E0B',
    secondaryColor: '#FEF08A',
    rimGlowColor: 'rgba(245, 158, 11, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 26%, rgba(245, 158, 11, 0.36) 0%, rgba(180, 83, 9, 0.22) 42%, rgba(10, 8, 10, 0.95) 82%)',
    beamGradient:
      'linear-gradient(164deg, rgba(254, 240, 138, 0.26) 8%, rgba(245, 158, 11, 0.18) 40%, transparent 76%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(245, 158, 11, 0.42) 0%, rgba(161, 98, 7, 0.18) 54%, transparent 78%)',
    particleKind: 'sand',
  },
  daioshuke: {
    family: 'steel',
    attributeLabel: '雷電屬性 · 電容矩陣',
    primaryColor: '#22D3EE',
    secondaryColor: '#3B82F6',
    rimGlowColor: 'rgba(34, 211, 238, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 28%, rgba(6, 182, 212, 0.34) 0%, rgba(37, 99, 235, 0.22) 42%, rgba(5, 10, 18, 0.95) 82%)',
    beamGradient:
      'linear-gradient(112deg, transparent 16%, rgba(34, 211, 238, 0.26) 46%, rgba(96, 165, 250, 0.14) 56%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(34, 211, 238, 0.4) 0%, rgba(37, 99, 235, 0.18) 54%, transparent 78%)',
    particleKind: 'spark',
  },
  vivian_anastasia: {
    family: 'prism',
    attributeLabel: '雙生屬性 · 秩序與渾沌',
    primaryColor: '#E2E8F0',
    secondaryColor: '#A855F7',
    rimGlowColor: 'rgba(226, 232, 240, 0.45)',
    backdropGradient:
      'radial-gradient(circle at 38% 30%, rgba(226, 232, 240, 0.24) 0%, rgba(147, 51, 234, 0.24) 46%, rgba(7, 8, 15, 0.95) 84%)',
    beamGradient:
      'linear-gradient(128deg, rgba(248, 250, 252, 0.22) 12%, rgba(192, 132, 252, 0.2) 52%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(226, 232, 240, 0.32) 0%, rgba(168, 85, 247, 0.2) 54%, transparent 78%)',
    particleKind: 'prism',
  },
  author: {
    family: 'prism',
    attributeLabel: '創世屬性 · 星彩奇蹟',
    primaryColor: '#FBBF24',
    secondaryColor: '#F472B6',
    rimGlowColor: 'rgba(251, 191, 36, 0.48)',
    backdropGradient:
      'radial-gradient(circle at 50% 26%, rgba(244, 114, 182, 0.3) 0%, rgba(251, 191, 36, 0.22) 42%, rgba(10, 8, 16, 0.94) 82%)',
    beamGradient:
      'linear-gradient(132deg, rgba(253, 224, 71, 0.22) 14%, rgba(244, 114, 182, 0.2) 50%, transparent 82%)',
    floorShadowGradient:
      'radial-gradient(ellipse at center, rgba(251, 191, 36, 0.38) 0%, rgba(244, 114, 182, 0.18) 54%, transparent 78%)',
    particleKind: 'prism',
  },
};

export function resolveVictoryAttributeTheme(
  charId: CharacterId,
  stance?: FighterStance
): VictoryAttributeTheme {
  const base = BASE_VICTORY_THEMES[charId];

  if (charId === 'akatsuki' && stance === 'edge') {
    return {
      ...base,
      attributeLabel: '極炎屬性 · 鋒刃解放',
      primaryColor: '#F43F5E',
      secondaryColor: '#FDE047',
      rimGlowColor: 'rgba(244, 63, 94, 0.54)',
      backdropGradient:
        'radial-gradient(circle at 50% 28%, rgba(225, 29, 72, 0.42) 0%, rgba(153, 27, 27, 0.24) 40%, rgba(6, 7, 12, 0.95) 82%)',
    };
  }

  if (charId === 'endarat') {
    if (stance === 'hell') {
      return {
        ...base,
        attributeLabel: '煉獄屬性 · 狂戰覺醒',
        primaryColor: '#F43F5E',
        secondaryColor: '#FB923C',
        rimGlowColor: 'rgba(244, 63, 94, 0.56)',
      };
    }
    return {
      ...base,
      attributeLabel: '冥騎屬性 · 闇夜鐵騎',
    };
  }

  if (charId === 'vivian_anastasia' && stance === 'hell') {
    return {
      ...base,
      attributeLabel: '渾沌屬性 · 逆界雙星',
      primaryColor: '#C084FC',
      secondaryColor: '#FB7185',
      rimGlowColor: 'rgba(192, 132, 252, 0.5)',
    };
  }

  return base;
}
