import 'dotenv/config';
import crypto from 'node:crypto';
import fsSync from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  ensureImageFileReady,
  normalizeAllImagesInDir,
  watchImagesInDir,
} from './server/imageNormalizer.ts';
import {
  ensureVideoFileReady,
  normalizeAllVideosInDir,
  watchVideosInDir,
} from './server/videoNormalizer.ts';
import {
  canDiscardCards,
  canPassTurn,
  canSwapTeamPositions,
  createInitialBattleState,
  discardCards,
  getAllFighterIds,
  getDefaultAllyTargetId,
  getDefaultNegativeTargetId,
  getDefaultTargetId,
  isAllySupportCardDef,
  isAnastasiaFrontMode,
  isCardPyramidSealed,
  isEnemyTargetingCardDef,
  isKagetsukiMoonlessBlocked,
  isValidLuoGuessDefId,
  passTurn,
  playCard,
  selectTeamAllyTarget,
  selectTeamTarget,
  submitAilanImprison,
  submitShulkVision,
  swapTeamPositions,
} from './src/engine/combatEngine.ts';
import {
  isCharacterSelectableInDifficulty,
  normalizeDifficulty,
  sanitizeCharTupleForDifficulty,
} from './src/data/difficultyRules.ts';
import type {
  BattleFormat,
  BattleState,
  CardInstance,
  CharacterId,
  CombatantId,
  FighterId,
  GameDifficulty,
  PlayerSide,
  PlayerState,
  ShulkVisionType,
} from './src/types/game.ts';
import type {
  ClientWsMessage,
  DraftState,
  RoomPublicState,
  RoomSummary,
  ServerWsMessage,
} from './src/types/multiplayer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const distDir = path.resolve(__dirname, 'dist');
const distIndexPath = path.join(distDir, 'index.html');
const IS_DEV_RUNTIME =
  process.env.NODE_ENV === 'development' ||
  process.argv.some((arg) => arg === '--port' || arg === '--host') ||
  Boolean(process.env.DISABLE_HMR);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (!IS_DEV_RUNTIME && fsSync.existsSync(distIndexPath));

const VALID_CHAR_IDS = new Set<CharacterId>([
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
]);

const VALID_VISION_TYPES = new Set<ShulkVisionType>(['attack', 'heal', 'speed']);

const VALID_FIGHTER_IDS = new Set<FighterId>(['left_0', 'left_1', 'right_0', 'right_1']);
function isValidCombatantId(battle: BattleState | null, id: unknown): id is CombatantId {
  if (typeof id !== 'string') return false;
  if (VALID_FIGHTER_IDS.has(id as FighterId)) return true;
  return Boolean(
    (battle?.summons && Object.prototype.hasOwnProperty.call(battle.summons, id)) ||
      (battle?.negativeSummons && Object.prototype.hasOwnProperty.call(battle.negativeSummons, id))
  );
}
function getBattleCombatant(battle: BattleState, id: CombatantId): PlayerState | undefined {
  return VALID_FIGHTER_IDS.has(id as FighterId)
    ? battle.fighters[id as FighterId]
    : battle.summons?.[id];
}
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STALE_SELECT_RECLAIM_MS = 25_000;
const TURN_ACTION_TIMEOUT_MS = 17_000;

interface PlayerSlot {
  token: string;
  ws: WebSocket | null;
  disconnectedAt: number | null;
}

interface GameRoom {
  code: string;
  version: number;
  matchSeq: number;
  createdAt: number;
  phase: 'SELECT' | 'BATTLE';
  format: BattleFormat;
  difficulty: GameDifficulty;
  turnTimerEnabled: boolean;
  left: PlayerSlot | null;
  right: PlayerSlot | null;
  leftCharIds: [CharacterId, CharacterId];
  rightCharIds: [CharacterId, CharacterId];
  leftReady: boolean;
  rightReady: boolean;
  draft: DraftState | null;
  rematchVotes: { left: boolean; right: boolean };
  battle: BattleState | null;
  turnTimer: ReturnType<typeof setTimeout> | null;
  lastActivityAt: number;
}

interface ClientAttachment {
  roomCode: string | null;
  side: PlayerSide | null;
  isAlive: boolean;
}

const rooms = new Map<string, GameRoom>();
const clientMeta = new WeakMap<WebSocket, ClientAttachment>();
let lobbyWss: WebSocketServer | null = null;

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[crypto.randomInt(ROOM_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function generateToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function createFreshDraft(): DraftState {
  const firstSide: PlayerSide = crypto.randomInt(2) === 0 ? 'left' : 'right';
  const secondSide: PlayerSide = firstSide === 'left' ? 'right' : 'left';
  return {
    firstSide,
    order: [firstSide, secondSide, firstSide, secondSide],
    step: 0,
    leftPicks: [null, null],
    rightPicks: [null, null],
  };
}

function isValidCharTuple(input: unknown): input is [CharacterId, CharacterId] {
  return (
    Array.isArray(input) &&
    input.length === 2 &&
    typeof input[0] === 'string' &&
    typeof input[1] === 'string' &&
    VALID_CHAR_IDS.has(input[0] as CharacterId) &&
    VALID_CHAR_IDS.has(input[1] as CharacterId)
  );
}

function maskHiddenCard(card: CardInstance, revealIdiyasWhiteShadow: boolean): CardInstance {
  if (revealIdiyasWhiteShadow && card.defId === 'idy_white_shadow') {
    return {
      uid: card.uid,
      defId: 'idy_white_shadow',
      name: '蓋牌',
      category: 'buff',
      summary: '',
      description: '',
      pyramidSealedRounds: card.pyramidSealedRounds,
    };
  }
  return {
    uid: card.uid,
    defId: 'hidden',
    name: '蓋牌',
    category: 'attack',
    summary: '',
    description: '',
    pyramidSealedRounds: card.pyramidSealedRounds,
  };
}

function redactBattleForSide(battle: BattleState | null, receiverSide: PlayerSide): BattleState | null {
  if (!battle) return null;
  // Reveal full board once match finishes so victory modal stats are complete
  if (battle.winner) return battle;

  const redactedFighters = { ...battle.fighters };
  getAllFighterIds(battle.format).forEach((fid) => {
    const f = battle.fighters[fid];
    if (f.side !== receiverSide) {
      redactedFighters[fid] = {
        ...f,
        lastVisionType: null,
        luoEliminatedGuessByCardUid: {},
        hand: f.hand.map((c) => maskHiddenCard(c, f.charId === 'idiyas')),
        deck: f.deck.map((c) => maskHiddenCard(c, false)),
        twinInactiveHand: undefined,
        twinInactiveDeck: undefined,
      };
    } else if (!f.isSummon && f.charId === 'luoluowei') {
      const maskLuoFaceDown = (c: CardInstance): CardInstance =>
        c.defId === 'luo_delusion'
          ? c
          : {
              uid: c.uid,
              defId: 'luo_hidden',
              name: '背面手牌',
              category: 'buff',
              summary: '',
              description: '',
              pyramidSealedRounds: c.pyramidSealedRounds,
            };
      redactedFighters[fid] = {
        ...f,
        hand: f.hand.map(maskLuoFaceDown),
        deck: f.deck.map(maskLuoFaceDown),
      };
    }
  });

  const redactedSummons: Record<string, PlayerState> = {};
  if (battle.summons) {
    Object.entries(battle.summons).forEach(([sid, s]) => {
      if (s.side !== receiverSide) {
        redactedSummons[sid] = {
          ...s,
          hand: s.hand.map((c) => maskHiddenCard(c, false)),
          deck: s.deck.map((c) => maskHiddenCard(c, false)),
        };
      } else {
        redactedSummons[sid] = s;
      }
    });
  }

  return {
    ...battle,
    fighters: redactedFighters,
    summons: redactedSummons,
    shulkActiveVisions: battle.shulkActiveVisions.filter(
      (v) => battle.fighters[v.shulkId]?.side === receiverSide
    ),
  };
}

function toPublicRoom(room: GameRoom, receiverSide: PlayerSide): RoomPublicState {
  return {
    roomCode: room.code,
    version: room.version,
    matchSeq: room.matchSeq,
    phase: room.phase,
    format: room.format,
    difficulty: room.difficulty,
    turnTimerEnabled: room.turnTimerEnabled,
    leftConnected: Boolean(room.left?.ws && room.left.ws.readyState === WebSocket.OPEN),
    rightConnected: Boolean(room.right?.ws && room.right.ws.readyState === WebSocket.OPEN),
    leftCharIds: room.leftCharIds,
    rightCharIds: room.rightCharIds,
    leftReady: room.leftReady,
    rightReady: room.rightReady,
    draft: room.draft
      ? {
          firstSide: room.draft.firstSide,
          order: [...room.draft.order] as [PlayerSide, PlayerSide, PlayerSide, PlayerSide],
          step: room.draft.step,
          leftPicks: [...room.draft.leftPicks] as [CharacterId | null, CharacterId | null],
          rightPicks: [...room.draft.rightPicks] as [CharacterId | null, CharacterId | null],
        }
      : null,
    rematchVotes: { ...room.rematchVotes },
    battle: redactBattleForSide(room.battle, receiverSide),
  };
}

function isSlotAvailableInSelect(slot: PlayerSlot | null, now: number): boolean {
  if (!slot) return true;
  if (slot.ws && slot.ws.readyState === WebSocket.OPEN) return false;
  return Boolean(slot.disconnectedAt && now - slot.disconnectedAt > STALE_SELECT_RECLAIM_MS);
}

function getOpenRoomSummaries(): RoomSummary[] {
  const now = Date.now();
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (room.phase !== 'SELECT') continue;
    const leftAlive = Boolean(room.left?.ws && room.left.ws.readyState === WebSocket.OPEN);
    const rightAlive = Boolean(room.right?.ws && room.right.ws.readyState === WebSocket.OPEN);
    if (!leftAlive && !rightAlive) continue;
    const hasOpenSlot =
      isSlotAvailableInSelect(room.left, now) || isSlotAvailableInSelect(room.right, now);
    if (!hasOpenSlot) continue;
    list.push({
      roomCode: room.code,
      format: room.format,
      difficulty: room.difficulty,
      leftCharIds: room.leftCharIds,
      hasLeft: leftAlive,
      hasRight: rightAlive,
      createdAt: room.createdAt,
    });
  }
  return list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
}

function sendJson(ws: WebSocket | null | undefined, payload: ServerWsMessage) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastLobbyList() {
  if (!lobbyWss) return;
  const payload: ServerWsMessage = {
    type: 'room:list',
    rooms: getOpenRoomSummaries(),
  };
  const encoded = JSON.stringify(payload);
  for (const client of lobbyWss.clients) {
    if (client.readyState !== WebSocket.OPEN) continue;
    const meta = clientMeta.get(client);
    if (!meta?.roomCode) {
      client.send(encoded);
    }
  }
}

function broadcastRoomState(room: GameRoom) {
  room.version += 1;
  if (room.left?.ws) {
    sendJson(room.left.ws, {
      type: 'room:state',
      room: toPublicRoom(room, 'left'),
    });
  }
  if (room.right?.ws) {
    sendJson(room.right.ws, {
      type: 'room:state',
      room: toPublicRoom(room, 'right'),
    });
  }
}

function clearRoomTurnTimer(room: GameRoom) {
  if (room.turnTimer) {
    clearTimeout(room.turnTimer);
    room.turnTimer = null;
  }
}

function scheduleRoomTurnTimer(room: GameRoom) {
  clearRoomTurnTimer(room);
  if (!room.turnTimerEnabled || room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
  if (
    room.battle.ailanImprisonPendingQueue.length > 0 ||
    room.battle.shulkVisionPendingQueue.length > 0
  ) {
    return;
  }
  const matchSeqAtSchedule = room.matchSeq;
  const turnSeqAtSchedule = room.battle.turnSequence;
  const actionsAtSchedule = room.battle.actionsRemaining;

  room.turnTimer = setTimeout(() => {
    room.turnTimer = null;
    if (!rooms.has(room.code) || room.phase !== 'BATTLE' || !room.battle || room.battle.winner) {
      return;
    }
    if (
      room.matchSeq !== matchSeqAtSchedule ||
      room.battle.turnSequence !== turnSeqAtSchedule ||
      room.battle.actionsRemaining !== actionsAtSchedule
    ) {
      return;
    }
    if (
      room.battle.ailanImprisonPendingQueue.length > 0 ||
      room.battle.shulkVisionPendingQueue.length > 0
    ) {
      return;
    }

    const fid = room.battle.activeFighterId;
    const actor = getBattleCombatant(room.battle, fid);
    if (!actor) return;

    let outcome:
      | ReturnType<typeof discardCards>
      | ReturnType<typeof passTurn>
      | null = null;
    const discardableHand = actor.hand.filter((c) => !isCardPyramidSealed(c));
    if (
      discardableHand.length > 0 &&
      !isKagetsukiMoonlessBlocked(room.battle, fid) &&
      canDiscardCards(room.battle, fid)
    ) {
      const randomCard = discardableHand[crypto.randomInt(discardableHand.length)];
      if (randomCard) {
        outcome = discardCards(room.battle, fid, [randomCard.uid]);
      }
    }
    if (!outcome && canPassTurn(room.battle, fid)) {
      outcome = passTurn(room.battle, fid);
    }
    if (!outcome) return;

    room.battle = outcome.nextState;
    room.version += 1;
    room.lastActivityAt = Date.now();

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
  }, TURN_ACTION_TIMEOUT_MS);
}

function detachClientFromCurrentRoom(ws: WebSocket, permanentLeave: boolean) {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode || !meta.side) return;

  const prevRoomCode = meta.roomCode;
  const prevSide = meta.side;
  const room = rooms.get(prevRoomCode);
  meta.roomCode = null;
  meta.side = null;
  if (!room) return;

  const resolvedSide: PlayerSide | null =
    room.left?.ws === ws ? 'left' : room.right?.ws === ws ? 'right' : prevSide;
  if (!resolvedSide) return;

  let notifyOpponentLeft = false;

  if (permanentLeave) {
    if (resolvedSide === 'left') {
      room.left = null;
      room.leftReady = false;
    } else {
      room.right = null;
      room.rightReady = false;
    }
    if (!room.left && !room.right) {
      clearRoomTurnTimer(room);
      rooms.delete(room.code);
      broadcastLobbyList();
      return;
    }
    if (room.phase === 'BATTLE') {
      clearRoomTurnTimer(room);
      room.phase = 'SELECT';
      room.leftReady = false;
      room.rightReady = false;
      room.rematchVotes = { left: false, right: false };
      room.battle = null;
      room.draft = room.format === '2v2' ? createFreshDraft() : null;
      notifyOpponentLeft = true;
    } else if (room.format === '2v2') {
      room.draft = createFreshDraft();
      room.leftReady = false;
      room.rightReady = false;
    }
  } else {
    const slot = resolvedSide === 'left' ? room.left : room.right;
    if (slot && slot.ws === ws) {
      slot.ws = null;
      slot.disconnectedAt = Date.now();
    }
  }

  room.lastActivityAt = Date.now();
  broadcastRoomState(room);
  if (notifyOpponentLeft) {
    const remainingWs = room.left?.ws ?? room.right?.ws;
    sendJson(remainingWs, {
      type: 'room:notice',
      message: '對手已離開房間，已返回選角大廳',
    });
  }
  broadcastLobbyList();
}

function handleMessage(ws: WebSocket, raw: string) {
  const metaForAlive = clientMeta.get(ws);
  if (metaForAlive) {
    metaForAlive.isAlive = true;
  }

  let msg: ClientWsMessage;
  try {
    msg = JSON.parse(raw) as ClientWsMessage;
  } catch {
    sendJson(ws, { type: 'room:error', message: '無效的連線指令格式', code: 'ACTION_INVALID' });
    return;
  }

  if (!msg || typeof msg.type !== 'string') return;

  if (msg.type === 'ping') {
    sendJson(ws, {
      type: 'pong',
      ts: typeof msg.ts === 'number' ? msg.ts : undefined,
    });
    return;
  }

  if (msg.type === 'room:list') {
    sendJson(ws, {
      type: 'room:list',
      rooms: getOpenRoomSummaries(),
    });
    return;
  }

  if (msg.type === 'room:create') {
    detachClientFromCurrentRoom(ws, true);
    const code = generateRoomCode();
    const token = generateToken();
    const difficulty = normalizeDifficulty(msg.difficulty);
    const rawLeftChars: [CharacterId, CharacterId] = isValidCharTuple(msg.charIds)
      ? msg.charIds
      : ['akatsuki', 'sotetsu'];
    const leftChars = sanitizeCharTupleForDifficulty(rawLeftChars, difficulty);
    const rightChars = sanitizeCharTupleForDifficulty(['kagetsuki', 'idiyas'], difficulty);
    const initialFormat: BattleFormat = msg.format === '1v1' ? '1v1' : '2v2';
    const now = Date.now();

    const room: GameRoom = {
      code,
      version: 1,
      matchSeq: 0,
      createdAt: now,
      phase: 'SELECT',
      format: initialFormat,
      difficulty,
      turnTimerEnabled: msg.turnTimerEnabled !== false,
      left: { token, ws, disconnectedAt: null },
      right: null,
      leftCharIds: leftChars,
      rightCharIds: rightChars,
      leftReady: false,
      rightReady: false,
      draft: initialFormat === '2v2' ? createFreshDraft() : null,
      rematchVotes: { left: false, right: false },
      battle: null,
      turnTimer: null,
      lastActivityAt: now,
    };
    rooms.set(code, room);
    clientMeta.set(ws, { roomCode: code, side: 'left', isAlive: true });

    sendJson(ws, {
      type: 'room:joined',
      roomCode: code,
      yourSide: 'left',
      playerToken: token,
      reclaimed: false,
      room: toPublicRoom(room, 'left'),
    });
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:join') {
    const normalizedCode =
      typeof msg.roomCode === 'string'
        ? msg.roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
        : '';
    if (!normalizedCode || normalizedCode.length < 4 || normalizedCode.length > 8) {
      sendJson(ws, {
        type: 'room:error',
        message: '請輸入正確的 6 碼房間代碼',
        code: 'INVALID_CODE',
      });
      return;
    }

    const room = rooms.get(normalizedCode);
    if (!room) {
      sendJson(ws, {
        type: 'room:error',
        message: `找不到房間「${normalizedCode}」，可能已關閉或逾時`,
        code: 'ROOM_NOT_FOUND',
      });
      return;
    }

    const prevToken = typeof msg.playerToken === 'string' ? msg.playerToken : '';
    let assignedSide: PlayerSide | null = null;
    let reclaimed = false;
    const now = Date.now();

    const retirePreviousSocket = (oldWs: WebSocket | null) => {
      if (oldWs && oldWs !== ws) {
        clientMeta.set(oldWs, { roomCode: null, side: null, isAlive: false });
        try {
          oldWs.terminate();
        } catch {
          // ignore
        }
      }
    };

    // 1. Reclaim slot via token if reconnecting (works in both SELECT and BATTLE)
    const isReclaimingLeft = Boolean(prevToken && room.left?.token === prevToken);
    const isReclaimingRight = Boolean(prevToken && room.right?.token === prevToken);
    if (!isReclaimingLeft && !isReclaimingRight) {
      const joinDifficulty = normalizeDifficulty(msg.difficulty);
      if (joinDifficulty !== room.difficulty) {
        const roomDiffLabel = room.difficulty === 'simple' ? '簡單模式' : '一般模式';
        sendJson(ws, {
          type: 'room:error',
          message: `不同難度的玩家無法連線對戰！房間「${normalizedCode}」為【${roomDiffLabel}】，請先切換相同難度後再加入。`,
          code: 'ACTION_INVALID',
        });
        return;
      }
    }

    if (isReclaimingLeft && room.left) {
      assignedSide = 'left';
      reclaimed = true;
      retirePreviousSocket(room.left.ws);
      room.left.ws = ws;
      room.left.disconnectedAt = null;
    } else if (isReclaimingRight && room.right) {
      assignedSide = 'right';
      reclaimed = true;
      retirePreviousSocket(room.right.ws);
      room.right.ws = ws;
      room.right.disconnectedAt = null;
    } else if (!room.right) {
      assignedSide = 'right';
      room.right = { token: generateToken(), ws, disconnectedAt: null };
    } else if (!room.left) {
      assignedSide = 'left';
      room.left = { token: generateToken(), ws, disconnectedAt: null };
    } else if (room.phase === 'SELECT' && isSlotAvailableInSelect(room.right, now)) {
      assignedSide = 'right';
      room.right = { token: generateToken(), ws, disconnectedAt: null };
      room.leftReady = false;
      room.rightReady = false;
      if (room.format === '2v2') {
        room.draft = createFreshDraft();
      }
    } else if (room.phase === 'SELECT' && isSlotAvailableInSelect(room.left, now)) {
      assignedSide = 'left';
      room.left = { token: generateToken(), ws, disconnectedAt: null };
      room.leftReady = false;
      room.rightReady = false;
      if (room.format === '2v2') {
        room.draft = createFreshDraft();
      }
    } else {
      sendJson(ws, {
        type: 'room:error',
        message: `房間「${normalizedCode}」目前人數已滿（2/2）`,
        code: 'ROOM_FULL',
      });
      return;
    }

    // Apply pre-selected characters when a new player joins in SELECT phase
    if (!reclaimed && room.phase === 'SELECT' && isValidCharTuple(msg.charIds)) {
      const sanitizedChars = sanitizeCharTupleForDifficulty(msg.charIds, room.difficulty);
      if (assignedSide === 'left') {
        room.leftCharIds = sanitizedChars;
        room.leftReady = false;
      } else {
        room.rightCharIds = sanitizedChars;
        room.rightReady = false;
      }
    }

    const existingMeta = clientMeta.get(ws);
    if (existingMeta?.roomCode && existingMeta.roomCode !== room.code) {
      detachClientFromCurrentRoom(ws, true);
    }
    clientMeta.set(ws, { roomCode: room.code, side: assignedSide, isAlive: true });
    room.lastActivityAt = now;

    const slot = assignedSide === 'left' ? room.left! : room.right!;
    sendJson(ws, {
      type: 'room:joined',
      roomCode: room.code,
      yourSide: assignedSide,
      playerToken: slot.token,
      reclaimed,
      room: toPublicRoom(room, assignedSide),
    });
    broadcastRoomState(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:leave') {
    detachClientFromCurrentRoom(ws, true);
    sendJson(ws, { type: 'room:list', rooms: getOpenRoomSummaries() });
    return;
  }

  // All remaining events require active room membership
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode || !meta.side) {
    sendJson(ws, { type: 'room:error', message: '尚未加入任何連線房間', code: 'ROOM_NOT_FOUND' });
    return;
  }
  const room = rooms.get(meta.roomCode);
  if (!room) {
    sendJson(ws, { type: 'room:error', message: '連線房間已關閉或逾時', code: 'ROOM_NOT_FOUND' });
    return;
  }

  const side = meta.side;
  room.lastActivityAt = Date.now();

  if (msg.type === 'room:update_team') {
    if (room.phase !== 'SELECT' || !isValidCharTuple(msg.charIds)) return;
    // In 2v2 mode, team picks are strictly governed by alternating draft
    if (room.format === '2v2') return;
    if (msg.charIds.some((cid) => !isCharacterSelectableInDifficulty(cid, room.difficulty))) {
      sendJson(ws, {
        type: 'room:error',
        message: '簡單模式下無法選擇「業」作為出戰角色',
        code: 'ACTION_INVALID',
      });
      return;
    }
    if (side === 'left') {
      room.leftCharIds = msg.charIds;
      room.leftReady = false;
    } else {
      room.rightCharIds = msg.charIds;
      room.rightReady = false;
    }
    broadcastRoomState(room);
    if (side === 'left') {
      broadcastLobbyList();
    }
    return;
  }

  if (msg.type === 'room:draft_pick') {
    if (room.phase !== 'SELECT' || room.format !== '2v2') return;
    const bothConnected =
      Boolean(room.left?.ws && room.left.ws.readyState === WebSocket.OPEN) &&
      Boolean(room.right?.ws && room.right.ws.readyState === WebSocket.OPEN);
    if (!bothConnected) {
      sendJson(ws, {
        type: 'room:error',
        message: '請等待對手加入房間後再進行 2v2 輪流選角',
        code: 'ACTION_INVALID',
      });
      return;
    }
    if (!room.draft) {
      room.draft = createFreshDraft();
    }
    if (room.draft.step >= 4) {
      sendJson(ws, {
        type: 'room:error',
        message: '雙方選角已完成，請點擊準備就緒或重新抽籤',
        code: 'ACTION_INVALID',
      });
      return;
    }
    if (room.draft.order[room.draft.step] !== side) {
      sendJson(ws, {
        type: 'room:error',
        message: '目前尚未輪到你的選角順位',
        code: 'NOT_YOUR_TURN',
      });
      return;
    }
    if (typeof msg.charId !== 'string' || !VALID_CHAR_IDS.has(msg.charId)) {
      sendJson(ws, { type: 'room:error', message: '無效的角色選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (!isCharacterSelectableInDifficulty(msg.charId, room.difficulty)) {
      sendJson(ws, {
        type: 'room:error',
        message: '簡單模式下無法選擇「業」作為出戰角色',
        code: 'ACTION_INVALID',
      });
      return;
    }
    const opponentPicks = side === 'left' ? room.draft.rightPicks : room.draft.leftPicks;
    if (opponentPicks.includes(msg.charId)) {
      sendJson(ws, {
        type: 'room:error',
        message: '對方已選擇此角色，無法重複選取',
        code: 'ACTION_INVALID',
      });
      return;
    }

    const myPicks = side === 'left' ? room.draft.leftPicks : room.draft.rightPicks;
    const targetSlot: 0 | 1 = myPicks[0] === null ? 0 : 1;
    myPicks[targetSlot] = msg.charId;
    room.draft.step += 1;
    room.leftReady = false;
    room.rightReady = false;

    if (room.draft.step === 4 && room.draft.leftPicks[0] && room.draft.leftPicks[1] && room.draft.rightPicks[0] && room.draft.rightPicks[1]) {
      room.leftCharIds = [room.draft.leftPicks[0], room.draft.leftPicks[1]];
      room.rightCharIds = [room.draft.rightPicks[0], room.draft.rightPicks[1]];
    }

    broadcastRoomState(room);
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:reset_draft') {
    if (room.phase !== 'SELECT' || room.format !== '2v2') return;
    room.draft = createFreshDraft();
    room.leftReady = false;
    room.rightReady = false;
    broadcastRoomState(room);
    const firstLabel = room.draft.firstSide === 'left' ? '左方（房主方）' : '右方（挑戰方）';
    const notice: ServerWsMessage = {
      type: 'room:notice',
      message: `已重新隨機抽籤選角順序：由${firstLabel}優先選擇！`,
    };
    sendJson(room.left?.ws, notice);
    sendJson(room.right?.ws, notice);
    return;
  }

  if (msg.type === 'room:update_format') {
    if (room.phase !== 'SELECT') return;
    const nextFormat: BattleFormat = msg.format === '1v1' ? '1v1' : '2v2';
    if (room.format !== nextFormat) {
      room.format = nextFormat;
      room.leftReady = false;
      room.rightReady = false;
      room.draft = nextFormat === '2v2' ? createFreshDraft() : null;
      broadcastRoomState(room);
      broadcastLobbyList();
    }
    return;
  }

  if (msg.type === 'room:update_timer') {
    if (room.phase !== 'SELECT') return;
    const nextEnabled = Boolean(msg.enabled);
    if (room.turnTimerEnabled !== nextEnabled) {
      room.turnTimerEnabled = nextEnabled;
      room.leftReady = false;
      room.rightReady = false;
      broadcastRoomState(room);
      const timerNotice: ServerWsMessage = {
        type: 'room:notice',
        message: nextEnabled
          ? '房間設定已變更：開啟每輪 15 秒計時機制'
          : '房間設定已變更：關閉每輪計時機制（不限時出牌）',
      };
      sendJson(room.left?.ws, timerNotice);
      sendJson(room.right?.ws, timerNotice);
    }
    return;
  }

  if (msg.type === 'room:set_ready') {
    if (room.phase !== 'SELECT') return;
    const readyVal = Boolean(msg.ready);
    if (readyVal && room.format === '2v2' && (!room.draft || room.draft.step < 4)) {
      sendJson(ws, {
        type: 'room:error',
        message: '請先完成雙方 2v2 輪流選角後再準備就緒',
        code: 'ACTION_INVALID',
      });
      return;
    }
    if (side === 'left') room.leftReady = readyVal;
    else room.rightReady = readyVal;

    const bothConnected =
      Boolean(room.left?.ws && room.left.ws.readyState === WebSocket.OPEN) &&
      Boolean(room.right?.ws && room.right.ws.readyState === WebSocket.OPEN);

    if (bothConnected && room.leftReady && room.rightReady) {
      room.phase = 'BATTLE';
      room.matchSeq += 1;
      room.rematchVotes = { left: false, right: false };
      room.battle = createInitialBattleState(room.leftCharIds, room.rightCharIds, room.format, {
        turnTimerEnabled: room.turnTimerEnabled,
        difficulty: room.difficulty,
      });
      broadcastLobbyList();
    }
    broadcastRoomState(room);
    if (room.phase === 'BATTLE') {
      scheduleRoomTurnTimer(room);
    }
    return;
  }

  if (msg.type === 'room:back_to_select') {
    const wasInBattle = room.phase === 'BATTLE' || room.battle !== null;
    clearRoomTurnTimer(room);
    room.phase = 'SELECT';
    room.leftReady = false;
    room.rightReady = false;
    room.rematchVotes = { left: false, right: false };
    room.battle = null;
    if (wasInBattle && room.format === '2v2') {
      room.draft = createFreshDraft();
    }
    broadcastRoomState(room);
    if (wasInBattle) {
      const otherWs = side === 'left' ? room.right?.ws : room.left?.ws;
      sendJson(otherWs, {
        type: 'room:notice',
        message: '對手已返回選角畫面，雙方已同步回到角色選擇介面',
      });
    }
    broadcastLobbyList();
    return;
  }

  if (msg.type === 'room:rematch_vote') {
    if (!room.battle || !room.battle.winner) return;
    if (side === 'left') room.rematchVotes.left = true;
    else room.rematchVotes.right = true;

    let startedRematch = false;
    if (room.rematchVotes.left && room.rematchVotes.right) {
      room.rematchVotes = { left: false, right: false };
      room.matchSeq += 1;
      room.battle = createInitialBattleState(room.leftCharIds, room.rightCharIds, room.format, {
        turnTimerEnabled: room.turnTimerEnabled,
        difficulty: room.difficulty,
      });
      startedRematch = true;
    }
    broadcastRoomState(room);
    if (startedRematch) {
      scheduleRoomTurnTimer(room);
      const rematchNotice: ServerWsMessage = {
        type: 'room:notice',
        message: '雙方同意再戰，新一場對決開始！',
      };
      sendJson(room.left?.ws, rematchNotice);
      sendJson(room.right?.ws, rematchNotice);
    }
    return;
  }

  if (msg.type === 'game:select_target') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (!isValidCombatantId(room.battle, msg.targetId)) return;
    const battlefield = msg.battlefield === 'negative' ? 'negative' : 'main';
    room.battle = selectTeamTarget(room.battle, side, msg.targetId, battlefield);
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'game:select_ally_target') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (typeof msg.targetId !== 'string' || !VALID_FIGHTER_IDS.has(msg.targetId)) return;
    room.battle = selectTeamAllyTarget(room.battle, side, msg.targetId);
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'game:swap_positions') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (room.battle.ailanImprisonPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成艾蘭．希耶妲「日光蘭之境」禁錮選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (room.battle.shulkVisionPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成羅恩賽斯特「本源窺探」選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (typeof msg.fighterId !== 'string' || !VALID_FIGHTER_IDS.has(msg.fighterId)) return;
    const actor = room.battle.fighters[msg.fighterId];
    if (!actor || actor.side !== side || room.battle.activeFighterId !== msg.fighterId) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的行動回合', code: 'NOT_YOUR_TURN' });
      return;
    }
    if (!canSwapTeamPositions(room.battle, msg.fighterId)) {
      sendJson(ws, { type: 'room:error', message: '目前無法交換前鋒與副將位置', code: 'ACTION_INVALID' });
      return;
    }
    const outcome = swapTeamPositions(room.battle, msg.fighterId);
    room.battle = outcome.nextState;
    room.version += 1;

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
    return;
  }

  if (msg.type === 'game:pass_turn') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (room.battle.ailanImprisonPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成艾蘭．希耶妲「日光蘭之境」禁錮選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (room.battle.shulkVisionPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成羅恩賽斯特「本源窺探」選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (!isValidCombatantId(room.battle, msg.fighterId)) return;
    const actor = getBattleCombatant(room.battle, msg.fighterId);
    if (!actor || actor.side !== side || room.battle.activeFighterId !== msg.fighterId) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的行動回合', code: 'NOT_YOUR_TURN' });
      return;
    }
    if (!canPassTurn(room.battle, msg.fighterId)) {
      sendJson(ws, { type: 'room:error', message: '目前無法放棄出牌機會', code: 'ACTION_INVALID' });
      return;
    }
    const outcome = passTurn(room.battle, msg.fighterId);
    room.battle = outcome.nextState;
    room.version += 1;

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
    return;
  }

  if (msg.type === 'game:discard_card') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (room.battle.ailanImprisonPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成艾蘭．希耶妲「日光蘭之境」禁錮選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (room.battle.shulkVisionPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成羅恩賽斯特「本源窺探」選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (!isValidCombatantId(room.battle, msg.fighterId)) return;
    const rawUids = Array.isArray(msg.cardUids) && msg.cardUids.length > 0
      ? msg.cardUids
      : typeof msg.cardUid === 'string' && msg.cardUid.length > 0
        ? [msg.cardUid]
        : [];
    if (
      rawUids.length === 0 ||
      rawUids.length > 2 ||
      rawUids.some((u) => typeof u !== 'string' || u.length === 0 || u.length > 80)
    ) {
      return;
    }
    const actor = getBattleCombatant(room.battle, msg.fighterId);
    if (!actor || actor.side !== side || room.battle.activeFighterId !== msg.fighterId) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的行動回合', code: 'NOT_YOUR_TURN' });
      return;
    }
    if (!canDiscardCards(room.battle, msg.fighterId, rawUids)) {
      sendJson(ws, { type: 'room:error', message: '目前無法丟棄該手牌', code: 'ACTION_INVALID' });
      return;
    }
    const outcome = discardCards(room.battle, msg.fighterId, rawUids);
    room.battle = outcome.nextState;
    room.version += 1;

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
    return;
  }

  if (msg.type === 'game:shulk_vision') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (room.battle.ailanImprisonPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成艾蘭．希耶妲「日光蘭之境」禁錮選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (typeof msg.fighterId !== 'string' || !VALID_FIGHTER_IDS.has(msg.fighterId)) return;
    if (typeof msg.targetId !== 'string' || !VALID_FIGHTER_IDS.has(msg.targetId)) return;
    if (typeof msg.visionType !== 'string' || !VALID_VISION_TYPES.has(msg.visionType)) return;
    const shulk = room.battle.fighters[msg.fighterId];
    if (
      !shulk ||
      shulk.side !== side ||
      room.battle.shulkVisionPendingQueue[0] !== msg.fighterId
    ) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的本源窺探選擇', code: 'NOT_YOUR_TURN' });
      return;
    }
    const outcome = submitShulkVision(room.battle, msg.fighterId, msg.targetId, msg.visionType);
    if (outcome.nextState === room.battle) {
      sendJson(ws, { type: 'room:error', message: '本源窺探目標或屬性無效（不可連選相同屬性）', code: 'ACTION_INVALID' });
      return;
    }
    room.battle = outcome.nextState;
    room.version += 1;

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
    return;
  }

  if (msg.type === 'game:ailan_imprison') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (typeof msg.fighterId !== 'string' || !VALID_FIGHTER_IDS.has(msg.fighterId)) return;
    if (typeof msg.targetId !== 'string' || !VALID_FIGHTER_IDS.has(msg.targetId)) return;
    const ailan = room.battle.fighters[msg.fighterId];
    if (
      !ailan ||
      ailan.side !== side ||
      room.battle.ailanImprisonPendingQueue[0] !== msg.fighterId
    ) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的日光蘭之境禁錮選擇', code: 'NOT_YOUR_TURN' });
      return;
    }
    const outcome = submitAilanImprison(room.battle, msg.fighterId, msg.targetId);
    if (outcome.nextState === room.battle) {
      sendJson(ws, { type: 'room:error', message: '日光蘭禁錮目標無效', code: 'ACTION_INVALID' });
      return;
    }
    room.battle = outcome.nextState;
    room.version += 1;

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
      });
    }
    scheduleRoomTurnTimer(room);
    return;
  }

  if (msg.type === 'game:play_card') {
    if (room.phase !== 'BATTLE' || !room.battle || room.battle.winner) return;
    if (room.battle.ailanImprisonPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成艾蘭．希耶妲「日光蘭之境」禁錮選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (room.battle.shulkVisionPendingQueue.length > 0) {
      sendJson(ws, { type: 'room:error', message: '請先完成羅恩賽斯特「本源窺探」選擇', code: 'ACTION_INVALID' });
      return;
    }
    if (!isValidCombatantId(room.battle, msg.fighterId)) return;
    if (typeof msg.cardUid !== 'string' || msg.cardUid.length === 0 || msg.cardUid.length > 80) {
      return;
    }

    const actor = getBattleCombatant(room.battle, msg.fighterId);
    if (!actor || actor.side !== side || room.battle.activeFighterId !== msg.fighterId) {
      sendJson(ws, { type: 'room:error', message: '目前並非你的出牌回合', code: 'NOT_YOUR_TURN' });
      return;
    }

    const card = actor.hand.find((c) => c.uid === msg.cardUid);
    if (!card) return;

    const requestedTarget = isValidCombatantId(room.battle, msg.targetId)
      ? msg.targetId
      : undefined;
    const isAllySupport = isAllySupportCardDef(card.defId);
    const isAnastasiaNegTargeting =
      isAnastasiaFrontMode(actor) &&
      !isAllySupport &&
      isEnemyTargetingCardDef(card.defId) &&
      Boolean(room.battle.negativeFighters);
    const resolvedTargetId = isAllySupport
      ? getDefaultAllyTargetId(
          room.battle,
          side,
          (requestedTarget && VALID_FIGHTER_IDS.has(requestedTarget as FighterId)
            ? (requestedTarget as FighterId)
            : undefined) ?? room.battle.selectedAllyTargetByTeam[side],
          msg.fighterId
        )
      : isAnastasiaNegTargeting
        ? getDefaultNegativeTargetId(
            room.battle,
            side,
            requestedTarget ?? room.battle.selectedNegativeTargetByTeam?.[side]
          )
        : getDefaultTargetId(
            room.battle,
            side,
            requestedTarget ?? room.battle.selectedTargetByTeam[side],
            true
          );
    const weigoBefore = actor.weigoStacks;

    const validGuessedDefId = isValidLuoGuessDefId(
      msg.guessedDefId,
      normalizeDifficulty(room.battle.difficulty)
    )
      ? msg.guessedDefId
      : undefined;
    const validBurialSealCount =
      typeof msg.burialSealCount === 'number' && Number.isFinite(msg.burialSealCount)
        ? Math.max(0, Math.min(10, Math.floor(msg.burialSealCount)))
        : undefined;
    const validCapacitorChoice =
      msg.capacitorChoice === 'slot' || msg.capacitorChoice === 'effect'
        ? msg.capacitorChoice
        : undefined;
    const validTargetBattlefield =
      msg.targetBattlefield === 'negative'
        ? 'negative'
        : msg.targetBattlefield === 'main'
          ? 'main'
          : isAnastasiaNegTargeting
            ? 'negative'
            : undefined;
    const outcome = playCard(
      room.battle,
      msg.fighterId,
      msg.cardUid,
      resolvedTargetId,
      validGuessedDefId,
      validBurialSealCount,
      validCapacitorChoice,
      validTargetBattlefield
    );
    if (outcome.nextState === room.battle) {
      sendJson(ws, {
        type: 'room:error',
        message: '目前無法出牌（受氣候或狀態限制）',
        code: 'ACTION_INVALID',
      });
      return;
    }
    room.battle = outcome.nextState;
    room.version += 1;

    const playedBy = {
      fighterId: msg.fighterId,
      targetId: resolvedTargetId,
      card: outcome.nextState.lastPlayed?.card ?? card,
      weigoBefore,
    };

    if (room.left?.ws) {
      sendJson(room.left.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'left'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
        playedBy,
      });
    }
    if (room.right?.ws) {
      sendJson(room.right.ws, {
        type: 'battle:event',
        room: toPublicRoom(room, 'right'),
        effects: outcome.effects,
        soundHint: outcome.soundHint,
        audioEvents: outcome.audioEvents,
        playedBy,
      });
    }
    scheduleRoomTurnTimer(room);
  }
}

async function bootstrapServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const publicAistudioDir = path.resolve(__dirname, 'public/assets/aistudio');
  const srcImagesDir = path.resolve(__dirname, 'src/assets/images');

  if (!IS_PROD) {
    app.use('/assets/aistudio', async (req, _res, next) => {
      try {
        const reqName = decodeURIComponent(req.path.replace(/^\/+/, ''));
        if (reqName && !reqName.includes('/')) {
          await Promise.all([
            ensureVideoFileReady(publicAistudioDir, reqName),
            ensureImageFileReady(publicAistudioDir, reqName),
          ]);
        }
      } catch {
        // Fall through to static handler
      }
      next();
    });

    watchVideosInDir(publicAistudioDir);
    watchImagesInDir(publicAistudioDir);
    watchImagesInDir(srcImagesDir);
    app.use(express.static(path.resolve(__dirname, 'public')));
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexPath);
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 64 * 1024,
    perMessageDeflate: {
      threshold: 1024,
    },
  });
  lobbyWss = wss;

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', 'http://localhost');
      if (reqUrl.pathname !== '/ws') {
        socket.destroy();
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    clientMeta.set(ws, { roomCode: null, side: null, isAlive: true });
    sendJson(ws, { type: 'room:list', rooms: getOpenRoomSummaries() });

    ws.on('pong', () => {
      const meta = clientMeta.get(ws);
      if (meta) meta.isAlive = true;
    });

    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf8');
      handleMessage(ws, text);
    });

    ws.on('close', () => {
      detachClientFromCurrentRoom(ws, false);
    });

    ws.on('error', () => {
      detachClientFromCurrentRoom(ws, false);
    });
  });

  // Periodic WebSocket keep-alive, dead-socket termination & idle room cleanup
  setInterval(() => {
    const now = Date.now();
    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      const meta = clientMeta.get(client);
      if (meta) {
        if (!meta.isAlive) {
          client.terminate();
          continue;
        }
        meta.isAlive = false;
      }
      client.ping();
    }
    let deletedAnyRoom = false;
    for (const [code, room] of rooms.entries()) {
      const leftOpen = Boolean(room.left?.ws && room.left.ws.readyState === WebSocket.OPEN);
      const rightOpen = Boolean(room.right?.ws && room.right.ws.readyState === WebSocket.OPEN);
      const maxIdleMs = leftOpen || rightOpen ? 2 * 60 * 60 * 1000 : 10 * 60 * 1000;
      if (now - room.lastActivityAt > maxIdleMs) {
        clearRoomTurnTimer(room);
        rooms.delete(code);
        deletedAnyRoom = true;
      }
    }
    if (deletedAnyRoom) {
      broadcastLobbyList();
    }
  }, 12_000);

  httpServer.on('error', (err) => {
    console.error('HTTP 伺服器錯誤:', err);
    process.exit(1);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`刃鳴決鬥伺服器運行於 http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
    if (!IS_PROD) {
      void normalizeAllVideosInDir(publicAistudioDir).catch((err) => {
        console.warn('[video-normalizer] 背景初始化影片格式檢查失敗:', err);
      });
      void normalizeAllImagesInDir(publicAistudioDir).catch((err) => {
        console.warn('[image-normalizer] 背景初始化圖片格式檢查失敗:', err);
      });
      void normalizeAllImagesInDir(srcImagesDir).catch((err) => {
        console.warn('[image-normalizer] 背景初始化圖片格式檢查失敗:', err);
      });
    }
  });
}

bootstrapServer().catch((err) => {
  console.error('伺服器啟動失敗:', err);
  process.exit(1);
});
