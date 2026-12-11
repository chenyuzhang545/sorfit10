import type { CharacterId, SceneClimateState } from '../types/game.ts';

export function isMeteorShower(climate?: SceneClimateState): boolean {
  return Boolean(climate?.meteorShower);
}

export function isDayClimate(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.dayPhase === 'day' || climate.dayPhase === 'blazing_sun';
}

export function isBlazingSun(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.dayPhase === 'blazing_sun';
}

export function isNightClimate(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.dayPhase === 'night' || climate.dayPhase === 'eternal_night';
}

export function isEternalNight(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.dayPhase === 'eternal_night';
}

export function isRainClimate(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.rain === 'rain' || climate.rain === 'storm';
}

export function isStormClimate(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.rain === 'storm';
}

export function isFullMoon(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.moon === 'full_moon';
}

export function isMoonlessNight(climate?: SceneClimateState): boolean {
  if (!climate || climate.meteorShower) return false;
  return climate.moon === 'moonless_night';
}

/**
 * Karma climate card-effect multiplier:
 * - Day type: -20%; Blazing Sun: extra -20% (total 0.6x)
 * - Night type: +20%; Eternal Night: extra +20% (total 1.4x)
 */
export function getKarmaClimateMultiplier(climate?: SceneClimateState): number {
  if (!climate || climate.meteorShower) return 1;
  let mult = 1;
  if (isDayClimate(climate)) mult -= 0.2;
  if (isBlazingSun(climate)) mult -= 0.2;
  if (isNightClimate(climate)) mult += 0.2;
  if (isEternalNight(climate)) mult += 0.2;
  return Math.round(mult * 100) / 100;
}

/**
 * Anastasia Night-type climate card effect multiplier:
 * - Night type (黑夜 / 永夜): +20% (1.2x)
 */
export function getAnastasiaClimateMultiplier(climate?: SceneClimateState): number {
  if (!climate || climate.meteorShower) return 1;
  return isNightClimate(climate) ? 1.2 : 1;
}

export function getDayPhaseLabel(climate: SceneClimateState): string {
  if (climate.meteorShower) return '流星雨';
  switch (climate.dayPhase) {
    case 'blazing_sun':
      return '烈陽';
    case 'day':
      return '白晝';
    case 'eternal_night':
      return '永夜';
    case 'night':
      return '黑夜';
  }
}

export function getMoonLabel(climate: SceneClimateState): string | null {
  if (climate.meteorShower) return null;
  if (climate.moon === 'full_moon') return '滿月';
  if (climate.moon === 'moonless_night') return '無月暗夜';
  return null;
}

export function getRainLabel(climate: SceneClimateState): string | null {
  if (climate.meteorShower) return null;
  if (climate.rain === 'storm') return '暴風雨';
  if (climate.rain === 'rain') return '降雨';
  return null;
}

export function getClimateHeadline(climate: SceneClimateState): string {
  if (climate.meteorShower) return '流星雨（永久星隕異象）';
  const parts: string[] = [getDayPhaseLabel(climate)];
  const moon = getMoonLabel(climate);
  if (moon) parts.push(moon);
  const rain = getRainLabel(climate);
  if (rain) parts.push(rain);
  return parts.join(' · ');
}

export function getMeteorShowerDamageRatio(round: number): number {
  if (round <= 30) return 0;
  return 0.1 * Math.pow(1.2, round - 31);
}

export function getMeteorShowerDamagePctText(round: number): string {
  if (round <= 30) return '10%';
  const pct = getMeteorShowerDamageRatio(round) * 100;
  return `${Number(pct.toFixed(1))}%`;
}

export interface CharacterClimateEffectItem {
  label: string;
  tone: 'buff' | 'debuff' | 'neutral';
}

/**
 * Returns active climate effects currently affecting a specific character.
 * Used in HP hover tooltips and the climate HUD inspector.
 */
export function getCharacterClimateEffects(
  charId: CharacterId,
  climate?: SceneClimateState
): CharacterClimateEffectItem[] {
  if (!climate) return [];
  if (climate.meteorShower) {
    return [{ label: '流星雨：每回合承受星隕真實傷害（無視護甲與免傷）', tone: 'debuff' }];
  }
  const items: CharacterClimateEffectItem[] = [];

  switch (charId) {
    case 'idiyas':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽：攻擊 +14% · 速度 +30%', tone: 'buff' });
      } else if (isDayClimate(climate)) {
        items.push({ label: '白晝：攻擊 +7% · 速度 +15%', tone: 'buff' });
      }
      if (isEternalNight(climate)) {
        items.push({ label: '永夜：每次出牌損失 2% 當前生命', tone: 'debuff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '無月暗夜：每次出牌額外損失 2.5% 最大生命', tone: 'debuff' });
      }
      break;

    case 'calaway':
      if (isDayClimate(climate)) {
        items.push({ label: '白晝：攻擊 +12% · 出牌回復 1% 已損生命', tone: 'buff' });
      } else if (isNightClimate(climate)) {
        items.push({ label: '黑夜：每回合回復 3% 已損生命', tone: 'buff' });
        items.push({ label: '黑夜：出牌有 12.5% 機率失手', tone: 'debuff' });
      }
      break;

    case 'akatsuki':
      if (isRainClimate(climate)) {
        items.push({ label: '降雨：居合閃反彈傷害 +20%', tone: 'buff' });
      }
      if (isFullMoon(climate)) {
        items.push({ label: '滿月：心一合天 / 鋒刃解放不消耗出牌次數', tone: 'buff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '無月暗夜：受到的傷害提高 15%', tone: 'debuff' });
      }
      break;

    case 'sotetsu':
      if (isRainClimate(climate)) {
        items.push({ label: '降雨：獲得護甲 +12.5%', tone: 'buff' });
      }
      if (isFullMoon(climate)) {
        items.push({ label: '滿月：攻擊 +20%', tone: 'buff' });
      }
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽：速度 -20%', tone: 'debuff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '無月暗夜：受到的傷害提高 15%', tone: 'debuff' });
      }
      break;

    case 'kagetsuki':
      if (isNightClimate(climate)) {
        items.push({ label: '黑夜：出牌時 12.5% 機率額外再出一張', tone: 'buff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '無月暗夜：無法出任何卡牌（結束時回復 35% 已損生命）', tone: 'debuff' });
      }
      break;

    case 'endarat':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽：攻擊 -11% · 每次出牌失去 2% 當前生命', tone: 'debuff' });
      } else if (isDayClimate(climate)) {
        items.push({ label: '白晝：攻擊 -7%', tone: 'debuff' });
      }
      if (isNightClimate(climate)) {
        items.push({ label: '黑夜：速度 +4', tone: 'buff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '無月暗夜：造成傷害等量回復生命', tone: 'buff' });
      }
      break;

    case 'yuyuchen':
      items.push({ label: '晝夜交替時獲得 2 層「輪轉時空」', tone: 'neutral' });
      break;

    case 'shulk':
      break;

    case 'li':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽：被動「流水銀刀」回血失效', tone: 'debuff' });
      }
      if (isStormClimate(climate)) {
        items.push({ label: '暴風雨：攻擊 +30% · 被動回血 +20%', tone: 'buff' });
      } else if (isRainClimate(climate)) {
        items.push({ label: '降雨：攻擊 +15% · 被動回血 +10%', tone: 'buff' });
      }
      break;

    case 'karma':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽（白晝系）：卡牌效果降低 40%（白晝 -20% · 烈陽額外 -20%）', tone: 'debuff' });
      } else if (isDayClimate(climate)) {
        items.push({ label: '白晝：卡牌效果降低 20%', tone: 'debuff' });
      }
      if (isEternalNight(climate)) {
        items.push({ label: '永夜（黑夜系）：卡牌效果上升 40%（黑夜 +20% · 永夜額外 +20%）', tone: 'buff' });
      } else if (isNightClimate(climate)) {
        items.push({ label: '黑夜：卡牌效果上升 20%', tone: 'buff' });
      }
      break;

    case 'manas':
      if (isRainClimate(climate)) {
        items.push({
          label: '降雨：出牌恢復自身 0.5% 最大生命 · 舉步白花改為回復 13% 已損生命 · 推進「森隱命息」冷卻',
          tone: 'buff',
        });
      }
      if (isStormClimate(climate)) {
        items.push({ label: '暴風雨：速度 +7', tone: 'buff' });
        items.push({ label: '暴風雨：受到傷害增加 20%', tone: 'debuff' });
      }
      break;

    case 'lushadela':
      if (isRainClimate(climate)) {
        items.push({
          label: isFullMoon(climate)
            ? '降雨＋滿月：「冷月長明」發揮 50% 效果（含滿月 +25% 共 62.5%）'
            : '降雨系氣候：被動「冷月長明」只會發揮 50% 效果',
          tone: 'debuff',
        });
      } else if (isFullMoon(climate)) {
        items.push({ label: '滿月輝映：「冷月長明」效果增強 25%', tone: 'buff' });
      } else {
        items.push({ label: '無降雨：「冷月長明」每回合正常判定', tone: 'neutral' });
      }
      break;

    case 'ailan':
      if (isNightClimate(climate)) {
        items.push({ label: '黑夜系氣候：每經過 3 次黑夜類型氣候重生次數 +1', tone: 'buff' });
      }
      break;

    case 'celesa':
      if (isRainClimate(climate)) {
        items.push({ label: '降雨系：回合開始有 20% 機率直接損失 1 隻召喚物', tone: 'debuff' });
      }
      if (isDayClimate(climate)) {
        items.push({ label: '白晝系：召喚時有 20% 機率額外召喚 1 隻召喚物', tone: 'buff' });
      }
      break;

    case 'ine':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽：若持有「流星」，下次手牌補充必定出現「碎星」', tone: 'buff' });
      }
      if (isNightClimate(climate)) {
        items.push({ label: '黑夜系：速度 +2 · 攻擊 -5', tone: 'neutral' });
      }
      break;

    case 'luoluowei':
      if (isNightClimate(climate)) {
        items.push({ label: '黑夜系：受到的傷害降低 10%', tone: 'buff' });
      }
      break;

    case 'nitona':
      if (isBlazingSun(climate)) {
        items.push({ label: '烈陽（白晝系）：每回合開始恢復 10% 日光能量（雙倍）', tone: 'buff' });
      } else if (isDayClimate(climate)) {
        items.push({ label: '白晝：每回合開始恢復 5% 日光能量', tone: 'buff' });
      }
      if (isMoonlessNight(climate)) {
        items.push({ label: '黑夜 · 無月暗夜：每回合失去 10% 日光能量（雙倍）', tone: 'debuff' });
      } else if (isNightClimate(climate)) {
        items.push({ label: '黑夜：每回合開始失去 5% 日光能量', tone: 'debuff' });
      }
      if (isRainClimate(climate)) {
        items.push({ label: '降雨系：「太陽庇佑」打出後不生效', tone: 'debuff' });
      }
      break;

    case 'daioshuke':
      items.push({ label: '晝夜切換時：自動於電容空位填入 1 層「！」', tone: 'buff' });
      if (isRainClimate(climate)) {
        items.push({ label: '降雨系：每回合開始從右往左失去 1 個電容符號', tone: 'debuff' });
      }
      break;

    case 'vivian_anastasia':
      if (climate.isChaos) {
        items.push({
          label: '晝夜紊亂：Vivian 攻擊力上升並固定為 65 · Anastasia 攻擊力下降並固定為 45',
          tone: 'neutral',
        });
      } else {
        if (isDayClimate(climate)) {
          items.push({ label: '白晝系：Vivian 攻擊力提高 15', tone: 'buff' });
        }
        if (isNightClimate(climate)) {
          items.push({ label: '黑夜系：Anastasia 卡牌效果提高 20%', tone: 'buff' });
        }
      }
      break;

    case 'author':
      if (isRainClimate(climate)) {
        items.push({ label: '降雨系：每回合開始時損失 2% 好心情', tone: 'debuff' });
      }
      break;
  }

  return items;
}
