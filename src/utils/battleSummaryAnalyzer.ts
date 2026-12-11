import { getAllFighterIds, getOrderedTeamFighterIds, isFighterAlive } from '../engine/combatEngine';
import {
  BattleFormat,
  BattleState,
  CharacterId,
  CombatLogEntry,
  FighterId,
  PlayerSide,
  PlayerState,
} from '../types/game';
import { MatchMode } from '../types/multiplayer';

export interface TeamPerformanceMetrics {
  side: PlayerSide;
  label: string;
  totalDamageDealt: number;
  totalDamageBlocked: number;
  totalDamageTaken: number;
  reflectDamageDealt: number;
  parriesTriggered: number;
  cardsPlayed: number;
  avgDamagePerCard: number;
  remainingHpPct: number;
  aliveCount: number;
  teamSize: number;
  fighters: Array<{
    id: FighterId;
    name: string;
    charId: CharacterId;
    portraitUrl: string;
    accentColor: string;
    slotLabel: string;
    alive: boolean;
    hp: number;
    maxHp: number;
    damageDealt: number;
    damageBlocked: number;
    reflectDamageDealt: number;
    parriesTriggered: number;
    cardsPlayed: number;
  }>;
}

export interface MvpHighlight {
  fighterId: FighterId;
  name: string;
  charId: CharacterId;
  side: PlayerSide;
  portraitUrl: string;
  accentColor: string;
  damageDealt: number;
  damageBlocked: number;
  cardsPlayed: number;
  parriesTriggered: number;
  roleTag: string;
}

export interface KeyKillMoment {
  id: string;
  round: number;
  side: PlayerSide | 'system';
  kind: 'ko' | 'specialWin' | 'summonKo' | 'turningPoint';
  badgeLabel: string;
  headline: string;
  detail: string;
  damageValue?: number;
}

export interface ComboHighlight {
  id: string;
  round: number;
  side: PlayerSide;
  actorName: string;
  actorCharId?: CharacterId;
  portraitUrl?: string;
  accentColor: string;
  comboLabel: string;
  headline: string;
  detail: string;
  totalDamage: number;
  hitCount: number;
}

export interface BattleSummaryReport {
  winner: PlayerSide | 'DRAW';
  format: BattleFormat;
  totalRounds: number;
  leftTeam: TeamPerformanceMetrics;
  rightTeam: TeamPerformanceMetrics;
  mvp: MvpHighlight | null;
  keyKills: KeyKillMoment[];
  comboHighlights: ComboHighlight[];
}

function stripLeadingSymbols(text: string): string {
  return text.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim();
}

function extractDamageNumbers(message: string): number {
  let total = 0;
  const dmgRegex = /(?:造成|共造成|反彈|附加|追加)\s*(\d+)\s*點(?:真實|固定)?傷害/g;
  let m: RegExpExecArray | null;
  while ((m = dmgRegex.exec(message)) !== null) {
    total += Number(m[1]) || 0;
  }
  if (total === 0) {
    const simpleHitRegex = /(\d+)\s*點(?:真實|固定)?傷害/g;
    while ((m = simpleHitRegex.exec(message)) !== null) {
      total += Number(m[1]) || 0;
    }
  }
  return total;
}

function getFighterCurrentAndMaxHp(f: PlayerState): { hp: number; maxHp: number } {
  if (f.charId === 'vivian_anastasia') {
    const vHp = Math.max(0, f.vivianHp ?? (f.twinMode === 'vivian' ? f.hp : 0));
    const aHp = Math.max(0, f.anastasiaHp ?? (f.twinMode === 'anastasia' ? f.hp : 0));
    const maxTwin = Math.max(1, f.maxHp * 2);
    return { hp: vHp + aHp, maxHp: maxTwin };
  }
  return { hp: isFighterAlive(f) ? Math.max(0, f.hp) : 0, maxHp: Math.max(1, f.maxHp) };
}

function buildTeamMetrics(
  battle: BattleState,
  side: PlayerSide,
  label: string
): TeamPerformanceMetrics {
  const orderedIds = getOrderedTeamFighterIds(battle, side);
  let totalDamageDealt = 0;
  let totalDamageBlocked = 0;
  let totalDamageTaken = 0;
  let reflectDamageDealt = 0;
  let parriesTriggered = 0;
  let cardsPlayed = 0;
  let hpSum = 0;
  let maxHpSum = 0;
  let aliveCount = 0;

  const fighters = orderedIds.map((fid) => {
    const f = battle.fighters[fid];
    const alive = isFighterAlive(f);
    if (alive) aliveCount += 1;
    const hpInfo = getFighterCurrentAndMaxHp(f);
    hpSum += hpInfo.hp;
    maxHpSum += hpInfo.maxHp;

    const dmgDealt = f.stats.totalDamageDealt ?? 0;
    const dmgBlocked = f.stats.totalDamageBlocked ?? 0;
    const dmgTaken = f.stats.totalDamageTaken ?? 0;
    const reflect = f.stats.reflectDamageDealt ?? 0;
    const parries = f.stats.parriesTriggered ?? 0;
    const played = f.stats.cardsPlayed ?? 0;

    totalDamageDealt += dmgDealt;
    totalDamageBlocked += dmgBlocked;
    totalDamageTaken += dmgTaken;
    reflectDamageDealt += reflect;
    parriesTriggered += parries;
    cardsPlayed += played;

    return {
      id: fid,
      name: f.name,
      charId: f.charId,
      portraitUrl: f.portraitUrl,
      accentColor: f.accentColor,
      slotLabel: battle.format === '1v1' ? (side === 'left' ? '左方' : '右方') : f.slot === 0 ? '前鋒' : '副將',
      alive,
      hp: f.hp,
      maxHp: f.maxHp,
      damageDealt: dmgDealt,
      damageBlocked: dmgBlocked,
      reflectDamageDealt: reflect,
      parriesTriggered: parries,
      cardsPlayed: played,
    };
  });

  // Include summons' stats in team totals if any summon dealt/blocked damage
  Object.values(battle.summons ?? {}).forEach((sum) => {
    if (sum.side !== side) return;
    totalDamageDealt += sum.stats.totalDamageDealt ?? 0;
    totalDamageBlocked += sum.stats.totalDamageBlocked ?? 0;
    reflectDamageDealt += sum.stats.reflectDamageDealt ?? 0;
    parriesTriggered += sum.stats.parriesTriggered ?? 0;
    cardsPlayed += sum.stats.cardsPlayed ?? 0;
  });

  return {
    side,
    label,
    totalDamageDealt,
    totalDamageBlocked,
    totalDamageTaken,
    reflectDamageDealt,
    parriesTriggered,
    cardsPlayed,
    avgDamagePerCard: cardsPlayed > 0 ? Math.round(totalDamageDealt / cardsPlayed) : 0,
    remainingHpPct: maxHpSum > 0 ? Math.min(100, Math.max(0, Math.round((hpSum / maxHpSum) * 100))) : 0,
    aliveCount,
    teamSize: orderedIds.length,
    fighters,
  };
}

function findMvp(battle: BattleState): MvpHighlight | null {
  const allIds = getAllFighterIds(battle.format);
  let best: MvpHighlight | null = null;
  let bestScore = -1;

  for (const fid of allIds) {
    const f = battle.fighters[fid];
    const dmg = f.stats.totalDamageDealt ?? 0;
    const blocked = f.stats.totalDamageBlocked ?? 0;
    const reflect = f.stats.reflectDamageDealt ?? 0;
    const parries = f.stats.parriesTriggered ?? 0;
    const played = f.stats.cardsPlayed ?? 0;
    const alive = isFighterAlive(f);
    const won = battle.winner === f.side;

    const score =
      dmg +
      blocked * 0.75 +
      reflect * 1.15 +
      parries * 45 +
      (alive ? 90 : 0) +
      (won ? 140 : 0);

    if (score > bestScore) {
      bestScore = score;
      let roleTag = '全場 MVP';
      if (blocked >= dmg && blocked >= 120) {
        roleTag = '鐵壁守護 MVP';
      } else if (parries >= 2 && reflect >= 80) {
        roleTag = '反制奇兵 MVP';
      } else if (dmg > 0) {
        roleTag = '核心輸出 MVP';
      }

      best = {
        fighterId: fid,
        name: f.name,
        charId: f.charId,
        side: f.side,
        portraitUrl: f.portraitUrl,
        accentColor: f.accentColor,
        damageDealt: dmg,
        damageBlocked: blocked,
        cardsPlayed: played,
        parriesTriggered: parries,
        roleTag,
      };
    }
  }

  return best;
}

function findActorVisual(battle: BattleState, actorName: string, side: PlayerSide) {
  const teamIds = getOrderedTeamFighterIds(battle, side);
  for (const fid of teamIds) {
    const f = battle.fighters[fid];
    if (actorName.includes(f.name) || f.name.includes(actorName)) {
      return {
        charId: f.charId,
        portraitUrl: f.portraitUrl,
        accentColor: f.accentColor,
        name: f.name,
      };
    }
  }
  const fallback = battle.fighters[teamIds[0]];
  return {
    charId: fallback?.charId,
    portraitUrl: fallback?.portraitUrl,
    accentColor: fallback?.accentColor ?? (side === 'left' ? '#60A5FA' : '#F87171'),
    name: actorName || fallback?.name || (side === 'left' ? '左方' : '右方'),
  };
}

function extractActorFromLog(
  entry: CombatLogEntry,
  battle: BattleState
): { name: string; side: PlayerSide } | null {
  const msg = stripLeadingSymbols(entry.message);
  if (entry.actorId) {
    const c = entry.actorId.startsWith('summon_')
      ? battle.summons?.[entry.actorId]
      : battle.fighters[entry.actorId as FighterId];
    if (c) return { name: c.name, side: c.side };
  }
  const allFighters = getAllFighterIds(battle.format).map((id) => battle.fighters[id]);
  for (const f of allFighters) {
    if (msg.startsWith(f.name) || msg.includes(`${f.name} `) || msg.includes(`「${f.name}」`)) {
      return { name: f.name, side: f.side };
    }
  }
  if (entry.actorSide) {
    return {
      name: entry.actorSide === 'left' ? '左方陣容' : '右方陣容',
      side: entry.actorSide,
    };
  }
  return null;
}

function extractCardNameFromLog(msg: string): string | null {
  const m = msg.match(/【([^】]+)】/);
  return m ? m[1] : null;
}

const COMBO_TRIGGER_PATTERN =
  /再動|多出一張|多出 1 張|連擊|追擊|連射|雙重斬|三段斬|拔刀斬|威合|白影流光萬破敵|洪流|鋒刃解放|心一合天|清浪碧海斷銀刀|天紊地滅|泰山壓頂|星破|流星|黑夜連影|殘影掠隙|開火|反彈\s*\d+\s*點傷害|妄想成真|鬼神降臨|惡神降臨|惡神指引/;

export function analyzeBattleSummary(
  battle: BattleState,
  matchMode: MatchMode,
  options?: { isOnline?: boolean; yourSide?: PlayerSide; isAdventure?: boolean }
): BattleSummaryReport {
  const isOnline = Boolean(options?.isOnline);
  const yourSide = options?.yourSide ?? 'left';
  const isAiMatch = Boolean(options?.isAdventure) || (!isOnline && matchMode === 'AI');

  const leftLabel = isOnline
    ? yourSide === 'left'
      ? '玩家方（你）'
      : '對手（左方）'
    : isAiMatch
      ? '玩家陣容'
      : '左方陣容';

  const rightLabel = isOnline
    ? yourSide === 'right'
      ? '玩家方（你）'
      : '對手（右方）'
    : isAiMatch
      ? '電腦 AI'
      : '右方陣容';

  const leftTeam = buildTeamMetrics(battle, 'left', leftLabel);
  const rightTeam = buildTeamMetrics(battle, 'right', rightLabel);
  const mvp = findMvp(battle);

  const chronological = [...battle.logs].reverse();

  // 1. Key Kills & Turning Points
  const keyKills: KeyKillMoment[] = [];
  for (let idx = 0; idx < chronological.length; idx++) {
    const entry = chronological[idx];
    const clean = stripLeadingSymbols(entry.message);

    // Skip generic match-end banner if we collect real kill/win triggers
    if (/^勝負已分！|^雙方全滅！平手收場！$/.test(clean)) {
      continue;
    }

    if (entry.type === 'ko') {
      const isAuthorMoodWin = clean.includes('好心情') && clean.includes('100%');
      const isSummon = clean.includes('召喚物');
      const isTwinAnastasiaKo = clean.includes('Anastasia') && clean.includes('陣亡');
      const isErosionKo = clean.includes('死亡侵蝕') && clean.includes('即死');

      let badgeLabel = '關鍵擊殺';
      let headline = clean;

      if (isAuthorMoodWin) {
        badgeLabel = '特殊制勝';
        const m = clean.match(/】([^\s的]+)的「好心情」/);
        headline = `${m?.[1] ?? '作者'} 好心情滿格制勝`;
      } else if (isSummon) {
        badgeLabel = '召喚摧毀';
        const m = clean.match(/召喚物【([^】]+)】/);
        headline = `擊毀召喚物 · ${m?.[1] ?? '機械單位'}`;
      } else if (isTwinAnastasiaKo) {
        badgeLabel = '雙生破陣';
        headline = 'Anastasia 陣亡 · 反世界瓦解';
      } else if (isErosionKo) {
        badgeLabel = '深淵斬殺';
        const m = clean.match(/^([^\s]+)\s*身上疊滿/);
        headline = `${m?.[1] ?? '目標'} 死亡侵蝕觸發即死`;
      } else {
        const koMatch = clean.match(/(?:左方|右方)「([^」]+)」戰敗退場/);
        if (koMatch) {
          // Look back 1-2 logs in same round to find killer & finishing blow
          let killerNote = '';
          for (let back = idx - 1; back >= Math.max(0, idx - 3); back--) {
            const prev = chronological[back];
            if (prev.round !== entry.round) break;
            const prevClean = stripLeadingSymbols(prev.message);
            const dmg = extractDamageNumbers(prevClean);
            const prevActor = extractActorFromLog(prev, battle);
            if (dmg > 0 && prevActor) {
              const card = extractCardNameFromLog(prevClean);
              killerNote = card
                ? `${prevActor.name}【${card}】斬落（${dmg} 傷）`
                : `${prevActor.name} 終結一擊（${dmg} 傷）`;
              break;
            }
          }
          headline = killerNote
            ? `${koMatch[1]} 遭擊破 · ${killerNote}`
            : `${koMatch[1]} 戰敗退場`;
        }
      }

      keyKills.push({
        id: `ko_${entry.id}`,
        round: entry.round,
        side: entry.actorSide ?? 'system',
        kind: isAuthorMoodWin ? 'specialWin' : isSummon ? 'summonKo' : 'ko',
        badgeLabel,
        headline,
        detail: clean,
      });
    } else if (clean.includes('Vivian') && clean.includes('陣亡')) {
      keyKills.push({
        id: `twin_ko_${entry.id}`,
        round: entry.round,
        side: entry.actorSide ?? 'system',
        kind: 'ko',
        badgeLabel: '雙生折損',
        headline: 'Vivian 陣亡 · Anastasia 緊急接戰',
        detail: clean,
      });
    }
  }

  // If fewer than 2 key moments occurred (e.g., 1v1 decisive blow or Author mood win), add top burst turning point(s)
  if (keyKills.length < 2) {
    const spikeCandidates: Array<{ entry: CombatLogEntry; clean: string; dmg: number }> = [];
    for (const entry of chronological) {
      const clean = stripLeadingSymbols(entry.message);
      const dmg = extractDamageNumbers(clean);
      if (dmg >= 90) {
        spikeCandidates.push({ entry, clean, dmg });
      }
    }
    spikeCandidates.sort((a, b) => b.dmg - a.dmg);
    for (const cand of spikeCandidates.slice(0, 2 - keyKills.length)) {
      const actor = extractActorFromLog(cand.entry, battle);
      const card = extractCardNameFromLog(cand.clean);
      keyKills.push({
        id: `turn_${cand.entry.id}`,
        round: cand.entry.round,
        side: actor?.side ?? cand.entry.actorSide ?? 'system',
        kind: 'turningPoint',
        badgeLabel: '重創轉折',
        headline: `${actor?.name ?? '戰局'}${card ? ` · 【${card}】` : ''} 重創 ${cand.dmg} 點`,
        detail: cand.clean,
        damageValue: cand.dmg,
      });
    }
    keyKills.sort((a, b) => a.round - b.round);
  }

  // 2. Combo & Burst Recaps
  const comboMap = new Map<string, ComboHighlight>();

  // First pass: detect contiguous same-round & same-side offensive chains
  let chainLogs: CombatLogEntry[] = [];
  const flushChain = () => {
    if (chainLogs.length === 0) return;
    const first = chainLogs[0];
    const actor = extractActorFromLog(first, battle);
    if (!actor) {
      chainLogs = [];
      return;
    }

    let totalDmg = 0;
    let triggerHits = 0;
    const cardNames: string[] = [];
    let bestDetail = '';
    let hasComboKeyword = false;

    for (const item of chainLogs) {
      const clean = stripLeadingSymbols(item.message);
      const dmg = extractDamageNumbers(clean);
      const card = extractCardNameFromLog(clean);
      if (card && !cardNames.includes(card)) {
        cardNames.push(card);
      }
      if (dmg > 0) {
        totalDmg += dmg;
        triggerHits += 1;
        if (!bestDetail || dmg > extractDamageNumbers(bestDetail)) {
          bestDetail = clean;
        }
      }
      const multiShot = clean.match(/發射\s*(\d+)\s*次/);
      if (multiShot) {
        triggerHits = Math.max(triggerHits, Number(multiShot[1]));
      }
      if (COMBO_TRIGGER_PATTERN.test(clean)) {
        hasComboKeyword = true;
        if (!bestDetail) bestDetail = clean;
      }
    }

    if (hasComboKeyword || triggerHits >= 2 || totalDmg >= 140) {
      const visual = findActorVisual(battle, actor.name, actor.side);
      let comboLabel = '連貫攻勢';
      if (cardNames.some((n) => /洪流|鋒刃解放|心一合天|清浪碧海斷銀刀|白影流光|泰山壓頂|天紊地滅|惡神降臨/.test(n))) {
        comboLabel = '奧義連攜';
      } else if (chainLogs.some((l) => /再動|多出一張|多出 1 張/.test(l.message))) {
        comboLabel = '再動連擊';
      } else if (chainLogs.some((l) => /追擊|連射|雙重斬|三段斬|黑夜連影/.test(l.message))) {
        comboLabel = '多段連擊';
      } else if (chainLogs.some((l) => /反彈/.test(l.message))) {
        comboLabel = '格檔反擊';
      } else if (totalDmg >= 180) {
        comboLabel = '高傷爆發';
      }

      const headlineCards = cardNames.slice(0, 2).map((c) => `【${c}】`).join(' → ');
      const key = `r${first.round}_${actor.side}_${visual.name}_${cardNames[0] ?? first.id}`;
      const existing = comboMap.get(key);
      if (!existing || totalDmg > existing.totalDamage) {
        comboMap.set(key, {
          id: `combo_${first.id}`,
          round: first.round,
          side: actor.side,
          actorName: visual.name,
          actorCharId: visual.charId,
          portraitUrl: visual.portraitUrl,
          accentColor: visual.accentColor,
          comboLabel,
          headline: headlineCards ? `${visual.name} ${headlineCards}` : `${visual.name} 回合連段`,
          detail: bestDetail || stripLeadingSymbols(first.message),
          totalDamage: totalDmg,
          hitCount: Math.max(1, triggerHits, cardNames.length),
        });
      }
    }

    chainLogs = [];
  };

  for (const entry of chronological) {
    if (entry.type === 'system' || entry.type === 'ko') {
      flushChain();
      continue;
    }
    const actor = extractActorFromLog(entry, battle);
    if (!actor) {
      flushChain();
      continue;
    }
    const prev = chainLogs[chainLogs.length - 1];
    const prevActor = prev ? extractActorFromLog(prev, battle) : null;
    if (
      prev &&
      prevActor &&
      prev.round === entry.round &&
      prevActor.side === actor.side
    ) {
      chainLogs.push(entry);
    } else {
      flushChain();
      chainLogs = [entry];
    }
  }
  flushChain();

  // Rank by combo excitement (damage + hit count + special label), keep top 4
  const comboHighlights = Array.from(comboMap.values())
    .sort((a, b) => {
      const scoreA = a.totalDamage + a.hitCount * 35 + (a.comboLabel === '奧義連攜' ? 90 : 0);
      const scoreB = b.totalDamage + b.hitCount * 35 + (b.comboLabel === '奧義連攜' ? 90 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 4)
    .sort((a, b) => a.round - b.round);

  return {
    winner: battle.winner ?? 'DRAW',
    format: battle.format,
    totalRounds: battle.round,
    leftTeam,
    rightTeam,
    mvp,
    keyKills: keyKills.slice(0, 5),
    comboHighlights,
  };
}
