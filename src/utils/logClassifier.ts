import { CombatLogEntry } from '../types/game';

export type LogCategory =
  | 'passive'
  | 'pierce'
  | 'status'
  | 'parry'
  | 'ko'
  | 'damage'
  | 'system'
  | 'action';

export interface ClassifiedLog {
  entry: CombatLogEntry;
  category: LogCategory;
  categoryLabel: string;
  isImportant: boolean;
  cleanMessage: string;
}

const PASSIVE_PATTERN =
  /觸發被動|發動被動|發動能力|本源窺探|百戰盔甲|流水銀刀|重鎧|無窮大使|殘影掠隙|擦槍走火|聖戰於心|闇騎|心合|踐踏|冷月長明|死亡共鳴/;
const PIERCE_PATTERN = /無視護甲/;
const CLIMATE_PATTERN =
  /場景氣候|晝夜紊亂|晝夜交替|烈陽|永夜|滿月|無月暗夜|暴風雨|降雨|黑夜失手|黑夜連影|黑夜調息|白晝回神/;
const STATUS_PATTERN =
  /流血|劇毒|潮濕|暈眩|降療|惡魔之握|索命|速度提升生效|速度提高|啟動秘式|行軍|減免|輪轉時空|死亡侵蝕|日光蘭禁錮/;
const PARRY_PATTERN = /格檔|反彈|閃避|無效|抵擋/;

/** Strip decorative leading emoji/symbol prefix so log prose stays crisp and uniform */
function stripLeadingSymbols(text: string): string {
  return text.replace(/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\s]+/u, '').trim();
}

export function classifyLogEntry(entry: CombatLogEntry): ClassifiedLog {
  const msg = entry.message;
  const cleanMessage = stripLeadingSymbols(msg);

  if (entry.type === 'ko') {
    return {
      entry,
      category: 'ko',
      categoryLabel: '擊破',
      isImportant: true,
      cleanMessage,
    };
  }

  if (PIERCE_PATTERN.test(msg)) {
    const isDot = /流血|劇毒/.test(msg);
    return {
      entry,
      category: isDot ? 'status' : 'pierce',
      categoryLabel: isDot ? '異常結算 · 無視護甲' : '無視護甲',
      isImportant: true,
      cleanMessage,
    };
  }

  if (PASSIVE_PATTERN.test(msg)) {
    return {
      entry,
      category: 'passive',
      categoryLabel: '發動被動',
      isImportant: true,
      cleanMessage,
    };
  }

  if (CLIMATE_PATTERN.test(msg)) {
    return {
      entry,
      category: 'status',
      categoryLabel: '場景氣候',
      isImportant: true,
      cleanMessage,
    };
  }

  if (STATUS_PATTERN.test(msg)) {
    const isSettlement = /流血|劇毒|暈眩|潮濕.*干擾|速度提升生效|啟動秘式/.test(msg);
    return {
      entry,
      category: 'status',
      categoryLabel: isSettlement ? '異常狀態結算' : '狀態變化',
      isImportant: true,
      cleanMessage,
    };
  }

  if (entry.type === 'parry' || PARRY_PATTERN.test(msg)) {
    return {
      entry,
      category: 'parry',
      categoryLabel: '格檔反制',
      isImportant: true,
      cleanMessage,
    };
  }

  if (entry.type === 'damage') {
    return {
      entry,
      category: 'damage',
      categoryLabel: '傷害',
      isImportant: false,
      cleanMessage,
    };
  }

  if (entry.type === 'system') {
    return {
      entry,
      category: 'system',
      categoryLabel: '回合',
      isImportant: false,
      cleanMessage,
    };
  }

  return {
    entry,
    category: 'action',
    categoryLabel: entry.type === 'buff' ? '增益' : '行動',
    isImportant: false,
    cleanMessage,
  };
}

export function getCategoryTextClass(category: LogCategory): string {
  switch (category) {
    case 'passive':
      return 'text-[#F5C563]';
    case 'pierce':
      return 'text-[#F472B6]';
    case 'status':
      return 'text-[#38BDF8]';
    case 'parry':
      return 'text-[#60A5FA]';
    case 'ko':
      return 'text-[#FDE047]';
    case 'damage':
      return 'text-[#FCA5A5]';
    case 'system':
      return 'text-[#D4A853]';
    default:
      return 'text-[#94A3B8]';
  }
}

export type LogTokenKind = 'plain' | 'damage' | 'heal' | 'block' | 'card' | 'status';

export interface LogHighlightToken {
  text: string;
  kind: LogTokenKind;
}

const LOG_CARD_REGEX = /^【[^】]+】/;
const LOG_HEAL_REGEX =
  /^(?:(?:恢復了?|回復了?|治癒了?|治療)\s*\d+(?:\.\d+)?(?:\s*[%％倍點])?(?:\s*(?:已損)?生命)?(?:（[+＋]\d+(?:\.\d+)?）)?|滿血復活|復活|恢復|回復|治癒|治療|溢出回復|生機)/;
const LOG_BLOCK_REGEX =
  /^(?:完全抵擋|抵擋了?|抵銷了?|轉化為\s*\d+(?:\.\d+)?\s*點?「?(?:屏障|護甲)」?|獲得\s*\d+(?:\.\d+)?\s*點?「?(?:護甲|屏障)」?|(?:剩餘|總)?(?:護甲|屏障)\s*\d+(?:\.\d+)?\s*點?|\d+(?:\.\d+)?\s*點?「?(?:護甲|屏障)」?|格檔反制|格檔|格擋|閃避了?|抵擋|抵銷|護甲|屏障|守勢|無效|減傷(?:\s*\d+(?:\.\d+)?\s*[%％])?)/;
const LOG_DAMAGE_REGEX =
  /^(?:(?:造成|受到|損失|扣減|反彈|附加|額外造成)\s*\d+(?:\.\d+)?(?:\s*[%％點])?(?:\s*(?:真實|物理|法術)?傷害|\s*生命|\s*日光能量)?|\d+(?:\.\d+)?\s*(?:點(?:真實)?傷害|傷害)|真實傷害|無視護甲|破甲|流血|劇毒|陣亡|擊破|傷害)/;
const LOG_STATUS_REGEX =
  /^(?:速度提升|速度提高|攻擊力?提升|永久增加)\s*\d+(?:\.\d+)?\s*(?:點(?:攻擊力|速度)?)?/;

const LOG_TOKEN_SCAN_REGEX =
  /【[^】]+】|(?:恢復了?|回復了?|治癒了?|治療)\s*\d+(?:\.\d+)?(?:\s*[%％倍點])?(?:\s*(?:已損)?生命)?(?:（[+＋]\d+(?:\.\d+)?）)?|滿血復活|復活|恢復|回復|治癒|治療|溢出回復|生機|完全抵擋|抵擋了?|抵銷了?|轉化為\s*\d+(?:\.\d+)?\s*點?「?(?:屏障|護甲)」?|獲得\s*\d+(?:\.\d+)?\s*點?「?(?:護甲|屏障)」?|(?:剩餘|總)?(?:護甲|屏障)\s*\d+(?:\.\d+)?\s*點?|\d+(?:\.\d+)?\s*點?「?(?:護甲|屏障)」?|格檔反制|格檔|格擋|閃避了?|抵擋|抵銷|護甲|屏障|守勢|無效|減傷(?:\s*\d+(?:\.\d+)?\s*[%％])?|(?:造成|受到|損失|扣減|反彈|附加|額外造成)\s*\d+(?:\.\d+)?(?:\s*[%％點])?(?:\s*(?:真實|物理|法術)?傷害|\s*生命|\s*日光能量)?|\d+(?:\.\d+)?\s*(?:點(?:真實)?傷害|傷害)|真實傷害|無視護甲|破甲|流血|劇毒|陣亡|擊破|傷害|(?:速度提升|速度提高|攻擊力?提升|永久增加)\s*\d+(?:\.\d+)?\s*(?:點(?:攻擊力|速度)?)?/g;

function classifyMatchedToken(segment: string): LogTokenKind {
  if (LOG_CARD_REGEX.test(segment)) return 'card';
  if (LOG_HEAL_REGEX.test(segment)) return 'heal';
  if (LOG_BLOCK_REGEX.test(segment)) return 'block';
  if (LOG_DAMAGE_REGEX.test(segment)) return 'damage';
  if (LOG_STATUS_REGEX.test(segment)) return 'status';
  return 'plain';
}

export function tokenizeCombatLogMessage(message: string): LogHighlightToken[] {
  if (!message) return [];
  const tokens: LogHighlightToken[] = [];
  let cursor = 0;
  LOG_TOKEN_SCAN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = LOG_TOKEN_SCAN_REGEX.exec(message)) !== null) {
    const start = match.index;
    const matched = match[0];
    if (start > cursor) {
      tokens.push({ text: message.slice(cursor, start), kind: 'plain' });
    }
    tokens.push({ text: matched, kind: classifyMatchedToken(matched) });
    cursor = start + matched.length;
  }

  if (cursor < message.length) {
    tokens.push({ text: message.slice(cursor), kind: 'plain' });
  }
  return tokens;
}

export function getLogTokenClass(kind: LogTokenKind): string {
  switch (kind) {
    case 'damage':
      return 'text-[#F87171] font-bold font-mono-num tabular-nums';
    case 'heal':
      return 'text-[#4ADE80] font-bold font-mono-num tabular-nums';
    case 'block':
      return 'text-[#60A5FA] font-bold font-mono-num tabular-nums';
    case 'card':
      return 'text-[#FDE68A] font-semibold';
    case 'status':
      return 'text-[#FBBF24] font-semibold font-mono-num tabular-nums';
    default:
      return '';
  }
}

