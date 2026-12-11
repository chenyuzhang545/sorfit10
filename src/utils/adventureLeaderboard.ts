import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
} from '../firebase';
import { CHARACTERS } from '../data/characters';
import type {
  AdventureLeaderboardEntry,
  AdventureLeaderboardSubmission,
  AdventureStageRoundRecord,
} from '../types/adventure';
import type { CharacterId } from '../types/game';

const LEADERBOARD_COLLECTION = 'adventureLeaderboard';
const LAST_PLAYER_NAME_KEY = 'bladering_adventure_player_name_v1';
const MAX_LEADERBOARD_QUERY_DOCS = 100;
const VALID_CHARACTER_IDS = new Set<string>(Object.keys(CHARACTERS));

export function getSavedAdventurePlayerName(): string {
  try {
    return (window.localStorage.getItem(LAST_PLAYER_NAME_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveAdventurePlayerName(name: string): void {
  try {
    const trimmed = name.trim().slice(0, 24);
    if (trimmed) {
      window.localStorage.setItem(LAST_PLAYER_NAME_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function sortLeaderboardEntries(
  entries: AdventureLeaderboardEntry[]
): AdventureLeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (a.stagesCleared !== b.stagesCleared) return b.stagesCleared - a.stagesCleared;
    const aFailures = typeof a.failuresCount === 'number' ? a.failuresCount : 0;
    const bFailures = typeof b.failuresCount === 'number' ? b.failuresCount : 0;
    if (aFailures !== bFailures) return aFailures - bFailures;
    if (a.totalRounds !== b.totalRounds) return a.totalRounds - b.totalRounds;
    if (a.clearedAll !== b.clearedAll) return a.clearedAll ? -1 : 1;
    return new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime();
  });
}

function mapSnapshotDoc(snapshotDoc: QueryDocumentSnapshot): AdventureLeaderboardEntry {
  const data = snapshotDoc.data();
  const createdAtRaw = data.createdAt;
  const completedAt =
    createdAtRaw instanceof Timestamp
      ? createdAtRaw.toDate().toISOString()
      : typeof data.completedAt === 'string'
        ? data.completedAt
        : new Date().toISOString();

  const stageRoundRecords: AdventureStageRoundRecord[] | undefined = Array.isArray(
    data.stageRoundRecords
  )
    ? data.stageRoundRecords
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 25)
        .map((item, idx) => ({
          stageIndex:
            typeof item.stageIndex === 'number' && Number.isInteger(item.stageIndex)
              ? item.stageIndex
              : idx,
          stageId: sanitizeText(item.stageId, 48) || `stage_${idx}`,
          stageName: sanitizeText(item.stageName, 32) || `第 ${idx + 1} 關`,
          rounds:
            typeof item.rounds === 'number' && Number.isInteger(item.rounds)
              ? Math.max(1, Math.min(999, item.rounds))
              : 1,
          cleared: Boolean(item.cleared),
        }))
    : undefined;

  const usedCharacters: CharacterId[] = Array.isArray(data.usedCharacters)
    ? data.usedCharacters
        .filter((cid): cid is CharacterId => typeof cid === 'string' && VALID_CHARACTER_IDS.has(cid))
        .slice(0, 32)
    : [];

  const failedStageName = sanitizeText(data.failedStageName, 32);

  return {
    id: snapshotDoc.id,
    playerName: sanitizeText(data.playerName, 24) || '無名挑戰者',
    stagesCleared:
      typeof data.stagesCleared === 'number' && Number.isInteger(data.stagesCleared)
        ? data.stagesCleared
        : 0,
    totalStages:
      typeof data.totalStages === 'number' && Number.isInteger(data.totalStages)
        ? data.totalStages
        : 16,
    clearedAll: Boolean(data.clearedAll),
    failuresCount:
      typeof data.failuresCount === 'number' && Number.isInteger(data.failuresCount)
        ? data.failuresCount
        : 0,
    totalRounds:
      typeof data.totalRounds === 'number' && Number.isInteger(data.totalRounds)
        ? data.totalRounds
        : 0,
    stageRoundRecords,
    usedCharacters,
    failedStageName: failedStageName || undefined,
    completedAt,
  };
}

function buildLeaderboardQuery() {
  return query(
    collection(db, LEADERBOARD_COLLECTION),
    where('stagesCleared', '>=', 0),
    orderBy('stagesCleared', 'desc'),
    limit(MAX_LEADERBOARD_QUERY_DOCS)
  );
}

export function formatLeaderboardErrorMessage(error: unknown): string {
  if (isFirestoreQuotaError(error)) {
    return '線上排行榜今日免費額度已達上限，請於太平洋時間午夜重置後再試。';
  }
  return '無法連線至線上排行榜，請檢查網路連線後重試。';
}

export async function fetchAdventureLeaderboard(): Promise<AdventureLeaderboardEntry[]> {
  try {
    const snapshot = await getDocs(buildLeaderboardQuery());
    const entries = snapshot.docs.map(mapSnapshotDoc);
    return sortLeaderboardEntries(entries);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
  }
}

export function subscribeAdventureLeaderboard(
  onData: (entries: AdventureLeaderboardEntry[]) => void,
  onError?: (error: Error) => void
): () => void {
  return onSnapshot(
    buildLeaderboardQuery(),
    (snapshot) => {
      const entries = sortLeaderboardEntries(snapshot.docs.map(mapSnapshotDoc));
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
      } catch (wrappedError) {
        onError?.(wrappedError instanceof Error ? wrappedError : new Error(String(wrappedError)));
      }
    }
  );
}

function sanitizeSubmission(payload: AdventureLeaderboardSubmission) {
  const playerName = sanitizeText(payload.playerName, 24) || '無名挑戰者';
  const totalStagesRaw = Number(payload.totalStages);
  const totalStages = Number.isInteger(totalStagesRaw)
    ? Math.max(5, Math.min(20, totalStagesRaw))
    : 16;
  const stagesClearedRaw = Number(payload.stagesCleared);
  const stagesCleared = Number.isInteger(stagesClearedRaw)
    ? Math.max(0, Math.min(totalStages, stagesClearedRaw))
    : 0;
  const clearedAll = Boolean(payload.clearedAll) && stagesCleared === totalStages;
  const failuresRaw = Number(payload.failuresCount);
  const failuresCount = Number.isInteger(failuresRaw)
    ? Math.max(0, Math.min(99, failuresRaw))
    : 0;

  const stageRoundRecords: AdventureStageRoundRecord[] = Array.isArray(payload.stageRoundRecords)
    ? payload.stageRoundRecords.slice(0, 25).map((item, idx) => {
        const sIdxRaw = Number(item.stageIndex);
        const roundsRaw = Number(item.rounds);
        return {
          stageIndex: Number.isInteger(sIdxRaw) ? Math.max(0, Math.min(30, sIdxRaw)) : idx,
          stageId: sanitizeText(item.stageId, 48) || `stage_${idx}`,
          stageName: sanitizeText(item.stageName, 32) || `第 ${idx + 1} 關`,
          rounds: Number.isInteger(roundsRaw) ? Math.max(1, Math.min(999, roundsRaw)) : 1,
          cleared: Boolean(item.cleared),
        };
      })
    : [];

  const totalRoundsRaw = Number(payload.totalRounds);
  const fallbackRounds = Number.isInteger(totalRoundsRaw)
    ? Math.max(0, Math.min(9999, totalRoundsRaw))
    : 0;
  const computedRounds =
    stageRoundRecords.length > 0
      ? stageRoundRecords.reduce((sum, item) => sum + item.rounds, 0)
      : fallbackRounds;
  const totalRounds = Math.max(0, Math.min(9999, computedRounds));

  const usedCharacters: CharacterId[] = Array.isArray(payload.usedCharacters)
    ? payload.usedCharacters
        .filter((cid): cid is CharacterId => typeof cid === 'string' && VALID_CHARACTER_IDS.has(cid))
        .slice(0, 32)
    : [];

  const failedStageName = clearedAll ? '' : sanitizeText(payload.failedStageName, 32);

  return {
    playerName,
    stagesCleared,
    totalStages,
    clearedAll,
    failuresCount,
    totalRounds,
    stageRoundRecords,
    usedCharacters,
    failedStageName,
    canRename: Boolean(payload.canRename),
  };
}

export async function submitAdventureLeaderboardEntryWithResult(
  payload: AdventureLeaderboardSubmission
): Promise<{ entry: AdventureLeaderboardEntry; entries: AdventureLeaderboardEntry[] }> {
  const sanitized = sanitizeSubmission(payload);
  if (sanitized.playerName && sanitized.playerName !== '無名挑戰者') {
    saveAdventurePlayerName(sanitized.playerName);
  }

  const entryId = `adv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const docPath = `${LEADERBOARD_COLLECTION}/${entryId}`;

  try {
    await setDoc(doc(db, LEADERBOARD_COLLECTION, entryId), {
      ...sanitized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  const entry: AdventureLeaderboardEntry = {
    id: entryId,
    playerName: sanitized.playerName,
    stagesCleared: sanitized.stagesCleared,
    totalStages: sanitized.totalStages,
    clearedAll: sanitized.clearedAll,
    failuresCount: sanitized.failuresCount,
    totalRounds: sanitized.totalRounds,
    stageRoundRecords: sanitized.stageRoundRecords,
    usedCharacters: sanitized.usedCharacters,
    failedStageName: sanitized.failedStageName || undefined,
    completedAt: new Date().toISOString(),
  };

  const entries = await fetchAdventureLeaderboard();
  return { entry, entries };
}

export async function submitAdventureLeaderboardEntry(
  payload: AdventureLeaderboardSubmission
): Promise<AdventureLeaderboardEntry[]> {
  const { entries } = await submitAdventureLeaderboardEntryWithResult(payload);
  return entries;
}

export async function renameAdventureLeaderboardEntry(
  entryId: string,
  playerName: string
): Promise<AdventureLeaderboardEntry[]> {
  const cleanId = sanitizeText(entryId, 128);
  const cleanName = sanitizeText(playerName, 24);
  if (!cleanId || !cleanName) {
    throw new Error('請輸入有效的挑戰者名稱');
  }
  saveAdventurePlayerName(cleanName);

  const docPath = `${LEADERBOARD_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, LEADERBOARD_COLLECTION, cleanId), {
      playerName: cleanName,
      canRename: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }

  return fetchAdventureLeaderboard();
}
