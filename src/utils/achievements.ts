import { useEffect, useState } from 'react';
import { CHARACTER_LIST } from '../data/characters';
import { BattleFormat, CharacterId } from '../types/game';

export type AchievementId =
  | 'tutorial_grad'
  | 'first_victory'
  | 'streak_3'
  | 'streak_5'
  | 'ten_wins'
  | 'all_characters'
  | 'solo_duelist'
  | 'duo_synergy'
  | 'ultimate_cast';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'crimson';

export type AchievementIconKey =
  | 'graduation'
  | 'trophy'
  | 'flame'
  | 'crown'
  | 'award'
  | 'users'
  | 'sword'
  | 'shield'
  | 'sparkles';

export interface PlayerProfile {
  totalMatches: number;
  totalWins: number;
  currentWinStreak: number;
  bestWinStreak: number;
  usedCharIds: CharacterId[];
  charUsageCounts: Partial<Record<CharacterId, number>>;
  won1v1Count: number;
  won2v2Count: number;
  ultimatesCast: number;
  tutorialCompleted: boolean;
  unlockedAt: Partial<Record<AchievementId, number>>;
}

export interface AchievementDefinition {
  id: AchievementId;
  title: string;
  description: string;
  tier: AchievementTier;
  icon: AchievementIconKey;
  getProgress: (profile: PlayerProfile) => { current: number; target: number };
}

const STORAGE_KEY = 'blade_duel_profile_v1';
const PROFILE_EVENT = 'blade-duel-profile-updated';

const TOTAL_CHARACTERS = CHARACTER_LIST.length;
const VALID_CHAR_ID_SET = new Set<string>(CHARACTER_LIST.map((c) => c.id));

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'tutorial_grad',
    title: '初窺劍道',
    description: '完成新手教學，掌握速度順位、出牌與陣型基礎。',
    tier: 'bronze',
    icon: 'graduation',
    getProgress: (p) => ({ current: p.tutorialCompleted ? 1 : 0, target: 1 }),
  },
  {
    id: 'first_victory',
    title: '初戰告捷',
    description: '贏得生涯第 1 場對戰勝利。',
    tier: 'bronze',
    icon: 'trophy',
    getProgress: (p) => ({ current: Math.min(1, p.totalWins), target: 1 }),
  },
  {
    id: 'ultimate_cast',
    title: '奧義覺醒',
    description: '在戰鬥中親手施放任意角色的奧義牌。',
    tier: 'bronze',
    icon: 'sparkles',
    getProgress: (p) => ({ current: Math.min(1, p.ultimatesCast), target: 1 }),
  },
  {
    id: 'solo_duelist',
    title: '單挑好手',
    description: '於 1v1 單挑模式贏得勝利。',
    tier: 'silver',
    icon: 'sword',
    getProgress: (p) => ({ current: Math.min(1, p.won1v1Count), target: 1 }),
  },
  {
    id: 'duo_synergy',
    title: '雙劍合璧',
    description: '於 2v2 雙打模式贏得勝利。',
    tier: 'silver',
    icon: 'shield',
    getProgress: (p) => ({ current: Math.min(1, p.won2v2Count), target: 1 }),
  },
  {
    id: 'streak_3',
    title: '連戰連捷',
    description: '達成 3 連勝紀錄。',
    tier: 'silver',
    icon: 'flame',
    getProgress: (p) => ({ current: Math.min(3, p.bestWinStreak), target: 3 }),
  },
  {
    id: 'streak_5',
    title: '達成 5 連勝',
    description: '勢如破竹，連續贏得 5 場對戰勝利。',
    tier: 'gold',
    icon: 'crown',
    getProgress: (p) => ({ current: Math.min(5, p.bestWinStreak), target: 5 }),
  },
  {
    id: 'ten_wins',
    title: '十勝宗師',
    description: '累計獲得 10 場對戰勝利。',
    tier: 'gold',
    icon: 'award',
    getProgress: (p) => ({ current: Math.min(10, p.totalWins), target: 10 }),
  },
  {
    id: 'all_characters',
    title: '使用過所有角色',
    description: `操作全部 ${TOTAL_CHARACTERS} 位劍士角色踏入決鬥場。`,
    tier: 'crimson',
    icon: 'users',
    getProgress: (p) => ({
      current: Math.min(TOTAL_CHARACTERS, p.usedCharIds.length),
      target: TOTAL_CHARACTERS,
    }),
  },
];

function createDefaultProfile(): PlayerProfile {
  return {
    totalMatches: 0,
    totalWins: 0,
    currentWinStreak: 0,
    bestWinStreak: 0,
    usedCharIds: [],
    charUsageCounts: {},
    won1v1Count: 0,
    won2v2Count: 0,
    ultimatesCast: 0,
    tutorialCompleted: false,
    unlockedAt: {},
  };
}

function sanitizeProfile(raw: unknown): PlayerProfile {
  const base = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
  const usedRaw = Array.isArray(obj.usedCharIds) ? obj.usedCharIds : [];
  const usedCharIds = Array.from(
    new Set(usedRaw.filter((id): id is CharacterId => typeof id === 'string' && VALID_CHAR_ID_SET.has(id)))
  );

  const charUsageCounts: Partial<Record<CharacterId, number>> = {};
  if (obj.charUsageCounts && typeof obj.charUsageCounts === 'object') {
    const countsObj = obj.charUsageCounts as Record<string, unknown>;
    for (const [key, val] of Object.entries(countsObj)) {
      if (VALID_CHAR_ID_SET.has(key)) {
        const count = num(val);
        if (count > 0) {
          charUsageCounts[key as CharacterId] = count;
        }
      }
    }
  }
  for (const usedId of usedCharIds) {
    if (!charUsageCounts[usedId]) {
      charUsageCounts[usedId] = 1;
    }
  }

  const unlockedAt: Partial<Record<AchievementId, number>> = {};
  if (obj.unlockedAt && typeof obj.unlockedAt === 'object') {
    const map = obj.unlockedAt as Record<string, unknown>;
    for (const def of ACHIEVEMENTS) {
      const ts = map[def.id];
      if (typeof ts === 'number' && Number.isFinite(ts) && ts > 0) {
        unlockedAt[def.id] = ts;
      }
    }
  }

  return {
    totalMatches: num(obj.totalMatches),
    totalWins: num(obj.totalWins),
    currentWinStreak: num(obj.currentWinStreak),
    bestWinStreak: num(obj.bestWinStreak),
    usedCharIds,
    charUsageCounts,
    won1v1Count: num(obj.won1v1Count),
    won2v2Count: num(obj.won2v2Count),
    ultimatesCast: num(obj.ultimatesCast),
    tutorialCompleted: Boolean(obj.tutorialCompleted),
    unlockedAt,
  };
}

export function loadPlayerProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    return sanitizeProfile(JSON.parse(raw));
  } catch {
    return createDefaultProfile();
  }
}

function savePlayerProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    window.dispatchEvent(new CustomEvent(PROFILE_EVENT));
  } catch {
    // Ignore storage quota or private-browsing write errors
  }
}

function evaluateAndUnlock(profile: PlayerProfile): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementDefinition[];
} {
  const now = Date.now();
  const nextUnlockedAt = { ...profile.unlockedAt };
  const newlyUnlocked: AchievementDefinition[] = [];

  for (const def of ACHIEVEMENTS) {
    if (nextUnlockedAt[def.id]) continue;
    const { current, target } = def.getProgress(profile);
    if (current >= target) {
      nextUnlockedAt[def.id] = now;
      newlyUnlocked.push(def);
    }
  }

  const finalProfile: PlayerProfile =
    newlyUnlocked.length > 0 ? { ...profile, unlockedAt: nextUnlockedAt } : profile;

  savePlayerProfile(finalProfile);
  return { profile: finalProfile, newlyUnlocked };
}

export function recordMatchStart(charIds: CharacterId[]): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementDefinition[];
} {
  const current = loadPlayerProfile();
  const validNew = Array.from(new Set(charIds.filter((id) => VALID_CHAR_ID_SET.has(id))));
  const mergedChars = Array.from(new Set<CharacterId>([...current.usedCharIds, ...validNew]));
  const nextCounts: Partial<Record<CharacterId, number>> = { ...current.charUsageCounts };
  for (const id of validNew) {
    nextCounts[id] = (nextCounts[id] ?? 0) + 1;
  }
  const updated: PlayerProfile = {
    ...current,
    usedCharIds: mergedChars,
    charUsageCounts: nextCounts,
  };
  return evaluateAndUnlock(updated);
}

export function recordMatchResult(params: {
  didWin: boolean;
  format: BattleFormat;
  usedCharIds: CharacterId[];
}): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementDefinition[];
} {
  const current = loadPlayerProfile();
  const validNew = params.usedCharIds.filter((id) => VALID_CHAR_ID_SET.has(id));
  const mergedChars = Array.from(new Set<CharacterId>([...current.usedCharIds, ...validNew]));
  const nextStreak = params.didWin ? current.currentWinStreak + 1 : 0;

  const updated: PlayerProfile = {
    ...current,
    totalMatches: current.totalMatches + 1,
    totalWins: current.totalWins + (params.didWin ? 1 : 0),
    currentWinStreak: nextStreak,
    bestWinStreak: Math.max(current.bestWinStreak, nextStreak),
    usedCharIds: mergedChars,
    won1v1Count: current.won1v1Count + (params.didWin && params.format === '1v1' ? 1 : 0),
    won2v2Count: current.won2v2Count + (params.didWin && params.format === '2v2' ? 1 : 0),
  };

  return evaluateAndUnlock(updated);
}

export function recordUltimateCast(): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementDefinition[];
} {
  const current = loadPlayerProfile();
  const updated: PlayerProfile = {
    ...current,
    ultimatesCast: current.ultimatesCast + 1,
  };
  return evaluateAndUnlock(updated);
}

export function recordTutorialCompleted(): {
  profile: PlayerProfile;
  newlyUnlocked: AchievementDefinition[];
} {
  const current = loadPlayerProfile();
  const updated: PlayerProfile = {
    ...current,
    tutorialCompleted: true,
  };
  return evaluateAndUnlock(updated);
}

export function getUnlockedAchievements(profile: PlayerProfile): AchievementDefinition[] {
  return ACHIEVEMENTS.filter((def) => Boolean(profile.unlockedAt[def.id]));
}

export function getPlayerRankTitle(unlockedCount: number): string {
  if (unlockedCount >= ACHIEVEMENTS.length) return '刃鳴劍聖';
  if (unlockedCount >= 7) return '劍道宗師';
  if (unlockedCount >= 5) return '秘傳武者';
  if (unlockedCount >= 3) return '道場精銳';
  if (unlockedCount >= 1) return '初階劍客';
  return '見習劍士';
}

export function usePlayerProfile(): PlayerProfile {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile());

  useEffect(() => {
    const sync = () => setProfile(loadPlayerProfile());
    window.addEventListener(PROFILE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(PROFILE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return profile;
}
