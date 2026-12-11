import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BattleFormat,
  CapacitorChoice,
  CharacterId,
  CombatAudioEvent,
  CombatantId,
  FighterId,
  FloatingEffect,
  GameDifficulty,
  LuoGuessDefId,
  PlayerSide,
  ShulkVisionType,
} from '../types/game';
import type {
  BattleEventMeta,
  ClientWsMessage,
  RoomErrorCode,
  RoomPublicState,
  RoomSummary,
  ServerWsMessage,
} from '../types/multiplayer';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface OnlineBattleEvent {
  seq: number;
  room: RoomPublicState;
  effects: FloatingEffect[];
  soundHint: 'slash' | 'heavySlash' | 'parry' | 'buff' | 'ko';
  audioEvents?: CombatAudioEvent[];
  playedBy?: BattleEventMeta;
}

const SESSION_ACTIVE_KEY = 'blade_duel_active_room_v1';
const SESSION_TOKEN_PREFIX = 'blade_duel_token_v1_';

export function extractRoomCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('room=')) {
      const url = trimmed.includes('://')
        ? new URL(trimmed)
        : new URL(`https://dummy.local/${trimmed.startsWith('?') ? trimmed : `?${trimmed}`}`);
      const param = url.searchParams.get('room');
      if (param) {
        return param.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
      }
    }
  } catch {
    // fallback to plain alphanumeric extraction
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function getInitialRoomCodeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (!raw) return null;
    const cleaned = extractRoomCode(raw);
    return cleaned.length >= 4 && cleaned.length <= 8 ? cleaned : null;
  } catch {
    return null;
  }
}

function updateUrlRoomParam(code: string | null) {
  try {
    const url = new URL(window.location.href);
    if (code) {
      url.searchParams.set('room', code);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore history errors in sandboxed iframes
  }
}

function saveRoomSession(roomCode: string, playerToken: string) {
  try {
    window.sessionStorage.setItem(
      SESSION_ACTIVE_KEY,
      JSON.stringify({ roomCode, playerToken })
    );
    window.sessionStorage.setItem(`${SESSION_TOKEN_PREFIX}${roomCode}`, playerToken);
  } catch {
    // ignore storage errors in restricted contexts
  }
}

function getSavedTokenForRoom(roomCode: string): string | undefined {
  try {
    const token = window.sessionStorage.getItem(`${SESSION_TOKEN_PREFIX}${roomCode}`);
    return token || undefined;
  } catch {
    return undefined;
  }
}

export function getSavedActiveRoomSession(): { roomCode: string; playerToken: string } | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_ACTIVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { roomCode?: string; playerToken?: string };
    if (
      typeof parsed?.roomCode === 'string' &&
      parsed.roomCode.length >= 4 &&
      typeof parsed?.playerToken === 'string' &&
      parsed.playerToken.length >= 8
    ) {
      return { roomCode: parsed.roomCode, playerToken: parsed.playerToken };
    }
    return null;
  } catch {
    return null;
  }
}

function clearSavedRoomSession(roomCode?: string | null) {
  try {
    window.sessionStorage.removeItem(SESSION_ACTIVE_KEY);
    if (roomCode) {
      window.sessionStorage.removeItem(`${SESSION_TOKEN_PREFIX}${roomCode}`);
    }
  } catch {
    // ignore
  }
}

interface QueuedAction {
  msg: ClientWsMessage;
  queuedAt: number;
}

export function useOnlineRoom(enabled: boolean) {
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [yourSide, setYourSide] = useState<PlayerSide | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<RoomErrorCode | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [openRooms, setOpenRooms] = useState<RoomSummary[]>([]);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [isJoiningOrCreating, setIsJoiningOrCreating] = useState<boolean>(false);
  const [lastBattleEvent, setLastBattleEvent] = useState<OnlineBattleEvent | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const roomVersionRef = useRef<number>(0);
  const roomMatchSeqRef = useRef<number>(-1);
  const roomPhaseRef = useRef<'SELECT' | 'BATTLE' | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const pingTimerRef = useRef<number | null>(null);
  const pongDeadlineTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef<number>(0);
  const eventSeqRef = useRef<number>(0);
  const pendingEntryActionRef = useRef<ClientWsMessage | null>(null);
  const queuedRoomActionsRef = useRef<QueuedAction[]>([]);
  const intentionalCloseRef = useRef<boolean>(false);
  const lastWakeupCheckRef = useRef<number>(0);
  const connectFnRef = useRef<() => void>(() => {});

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (pingTimerRef.current !== null) {
      window.clearInterval(pingTimerRef.current);
      pingTimerRef.current = null;
    }
    if (pongDeadlineTimerRef.current !== null) {
      window.clearTimeout(pongDeadlineTimerRef.current);
      pongDeadlineTimerRef.current = null;
    }
  }, []);

  const showTransientNotice = useCallback((msg: string) => {
    setNoticeMsg(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeMsg(null);
      noticeTimerRef.current = null;
    }, 4500);
  }, []);

  const enqueueRoomAction = useCallback((msg: ClientWsMessage) => {
    const now = Date.now();
    // Coalesce idempotent selector/setting updates so we only replay the latest intent
    const replaceableTypes = new Set<ClientWsMessage['type']>([
      'room:update_team',
      'room:update_format',
      'room:update_timer',
      'room:set_ready',
      'room:back_to_select',
      'game:select_target',
      'game:select_ally_target',
    ]);
    if (replaceableTypes.has(msg.type)) {
      queuedRoomActionsRef.current = [
        ...queuedRoomActionsRef.current.filter((item) => item.msg.type !== msg.type),
        { msg, queuedAt: now },
      ];
      return;
    }
    // Keep up to 3 recent actions (drop stale >6s)
    queuedRoomActionsRef.current = [
      ...queuedRoomActionsRef.current.filter((item) => now - item.queuedAt < 6000),
      { msg, queuedAt: now },
    ].slice(-3);
  }, []);

  const flushQueuedRoomActions = useCallback((ws: WebSocket) => {
    if (ws.readyState !== WebSocket.OPEN || queuedRoomActionsRef.current.length === 0) return;
    const now = Date.now();
    const toSend = queuedRoomActionsRef.current.filter((item) => now - item.queuedAt < 6000);
    queuedRoomActionsRef.current = [];
    for (const item of toSend) {
      ws.send(JSON.stringify(item.msg));
    }
  }, []);

  const sendMessage = useCallback(
    (msg: ClientWsMessage, queueIfDisconnected = false): boolean => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        return true;
      }
      if (queueIfDisconnected && roomCodeRef.current) {
        enqueueRoomAction(msg);
      }
      return false;
    },
    [enqueueRoomAction]
  );

  const sendHealthPing = useCallback((ws: WebSocket, deadlineMs = 5500) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (pongDeadlineTimerRef.current !== null) {
      window.clearTimeout(pongDeadlineTimerRef.current);
      pongDeadlineTimerRef.current = null;
    }
    try {
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() } satisfies ClientWsMessage));
    } catch {
      return;
    }
    pongDeadlineTimerRef.current = window.setTimeout(() => {
      pongDeadlineTimerRef.current = null;
      if (wsRef.current !== ws) return;
      // Zombie half-open socket detected: force close & fast reconnect
      retryCountRef.current = 0;
      setStatus('reconnecting');
      try {
        ws.close();
      } catch {
        // ignore
      }
      if (wsRef.current === ws) {
        wsRef.current = null;
        connectFnRef.current();
      }
    }, deadlineMs);
  }, []);

  const applyRoomState = useCallback((incoming: RoomPublicState, force = false) => {
    if (!force && roomCodeRef.current === incoming.roomCode && incoming.version < roomVersionRef.current) {
      return false;
    }
    const prevPhase = roomPhaseRef.current;
    const prevMatchSeq = roomMatchSeqRef.current;
    roomVersionRef.current = incoming.version;
    roomPhaseRef.current = incoming.phase;
    roomMatchSeqRef.current = incoming.matchSeq;

    // Prevent stale post-battle event from re-triggering victory screen on rematch or next match
    if (
      incoming.phase !== 'BATTLE' ||
      incoming.battle === null ||
      (prevMatchSeq !== -1 && prevMatchSeq !== incoming.matchSeq)
    ) {
      setLastBattleEvent(null);
    }
    if (prevPhase === 'BATTLE' && incoming.phase === 'SELECT') {
      queuedRoomActionsRef.current = [];
    }

    setRoom(incoming);
    return true;
  }, []);

  const connect = useCallback(() => {
    if (!enabled) return;
    const existing = wsRef.current;
    if (
      existing &&
      (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    intentionalCloseRef.current = false;
    setStatus(retryCountRef.current > 0 ? 'reconnecting' : 'connecting');

    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${wsProtocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      retryCountRef.current = 0;
      setStatus('connected');
      setErrorMsg(null);
      setErrorCode(null);

      // Rejoin active room on reconnect, or restore saved tab session if URL lacks ?room=
      if (roomCodeRef.current && tokenRef.current) {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomCode: roomCodeRef.current,
            playerToken: tokenRef.current,
          } satisfies ClientWsMessage)
        );
      } else if (pendingEntryActionRef.current) {
        ws.send(JSON.stringify(pendingEntryActionRef.current));
        pendingEntryActionRef.current = null;
      } else if (!getInitialRoomCodeFromUrl()) {
        const saved = getSavedActiveRoomSession();
        if (saved) {
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomCode: saved.roomCode,
              playerToken: saved.playerToken,
            } satisfies ClientWsMessage)
          );
        }
      }

      if (pingTimerRef.current !== null) {
        window.clearInterval(pingTimerRef.current);
      }
      // Initial RTT probe + periodic keep-alive every 10s
      sendHealthPing(ws, 5500);
      pingTimerRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          sendHealthPing(ws, 5500);
        }
      }, 10_000);
    };

    ws.onmessage = (event) => {
      let parsed: ServerWsMessage;
      try {
        parsed = JSON.parse(String(event.data)) as ServerWsMessage;
      } catch {
        return;
      }

      if (parsed.type === 'pong') {
        if (pongDeadlineTimerRef.current !== null) {
          window.clearTimeout(pongDeadlineTimerRef.current);
          pongDeadlineTimerRef.current = null;
        }
        if (typeof parsed.ts === 'number') {
          setLatencyMs(Math.max(1, Date.now() - parsed.ts));
        }
        return;
      }

      if (parsed.type === 'room:list') {
        setOpenRooms(parsed.rooms);
        return;
      }

      if (parsed.type === 'room:notice') {
        showTransientNotice(parsed.message);
        return;
      }

      if (parsed.type === 'room:error') {
        setIsJoiningOrCreating(false);
        setErrorMsg(parsed.message);
        setErrorCode(parsed.code ?? null);
        if (parsed.code === 'ROOM_NOT_FOUND') {
          const prevCode = roomCodeRef.current;
          roomCodeRef.current = null;
          tokenRef.current = null;
          roomVersionRef.current = 0;
          roomMatchSeqRef.current = -1;
          roomPhaseRef.current = null;
          queuedRoomActionsRef.current = [];
          setLastBattleEvent(null);
          setRoom(null);
          setYourSide(null);
          clearSavedRoomSession(prevCode);
          clearSavedRoomSession(getInitialRoomCodeFromUrl());
          updateUrlRoomParam(null);
          ws.send(JSON.stringify({ type: 'room:list' } satisfies ClientWsMessage));
        }
        return;
      }

      if (parsed.type === 'room:joined') {
        setIsJoiningOrCreating(false);
        const wasDifferentRoom = roomCodeRef.current !== parsed.roomCode;
        roomCodeRef.current = parsed.roomCode;
        tokenRef.current = parsed.playerToken;
        saveRoomSession(parsed.roomCode, parsed.playerToken);
        setYourSide(parsed.yourSide);
        applyRoomState(parsed.room, wasDifferentRoom || Boolean(parsed.reclaimed));
        setErrorMsg(null);
        setErrorCode(null);
        updateUrlRoomParam(parsed.roomCode);
        if (parsed.reclaimed) {
          showTransientNotice('已自動恢復原本對戰連線');
        }
        flushQueuedRoomActions(ws);
        return;
      }

      if (parsed.type === 'room:state') {
        applyRoomState(parsed.room);
        return;
      }

      if (parsed.type === 'battle:event') {
        if (applyRoomState(parsed.room) && parsed.room.phase === 'BATTLE' && parsed.room.battle) {
          eventSeqRef.current += 1;
          setLastBattleEvent({
            seq: eventSeqRef.current,
            room: parsed.room,
            effects: parsed.effects,
            soundHint: parsed.soundHint,
            audioEvents: parsed.audioEvents,
            playedBy: parsed.playedBy,
          });
        }
      }
    };

    ws.onclose = () => {
      clearTimers();
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      if (intentionalCloseRef.current || !enabled) {
        setStatus('disconnected');
        return;
      }
      // Fast first retry (350ms -> 800ms -> 1500ms -> 3000ms -> 5000ms)
      const scheduleMs = [350, 800, 1500, 3000, 5000][Math.min(retryCountRef.current, 4)];
      retryCountRef.current += 1;
      setStatus('reconnecting');
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, scheduleMs);
    };

    ws.onerror = () => {
      // onclose handles retry
    };
  }, [
    enabled,
    applyRoomState,
    clearTimers,
    flushQueuedRoomActions,
    sendHealthPing,
    showTransientNotice,
  ]);

  useEffect(() => {
    connectFnRef.current = connect;
  }, [connect]);

  // Mobile app-switch / network-change fast recovery
  useEffect(() => {
    if (!enabled) return;

    const handleWakeupOrOnline = () => {
      const now = Date.now();
      if (now - lastWakeupCheckRef.current < 800) return;
      lastWakeupCheckRef.current = now;

      const ws = wsRef.current;
      if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
        retryCountRef.current = 0;
        connect();
        return;
      }
      if (ws.readyState === WebSocket.OPEN) {
        sendHealthPing(ws, 2500);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        handleWakeupOrOnline();
      }
    };

    window.addEventListener('online', handleWakeupOrOnline);
    window.addEventListener('pageshow', handleWakeupOrOnline);
    window.addEventListener('focus', handleWakeupOrOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('online', handleWakeupOrOnline);
      window.removeEventListener('pageshow', handleWakeupOrOnline);
      window.removeEventListener('focus', handleWakeupOrOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, connect, sendHealthPing]);

  useEffect(() => {
    if (enabled) {
      connect();
      return () => {
        intentionalCloseRef.current = true;
        clearTimers();
        if (noticeTimerRef.current !== null) {
          window.clearTimeout(noticeTimerRef.current);
          noticeTimerRef.current = null;
        }
        if (wsRef.current) {
          wsRef.current.close();
          wsRef.current = null;
        }
        setStatus('disconnected');
      };
    } else {
      intentionalCloseRef.current = true;
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setStatus('disconnected');
    }
  }, [enabled, connect, clearTimers]);

  const forceReconnect = useCallback(() => {
    retryCountRef.current = 0;
    clearTimers();
    const existing = wsRef.current;
    wsRef.current = null;
    if (existing) {
      try {
        existing.close();
      } catch {
        // ignore
      }
    }
    connect();
  }, [clearTimers, connect]);

  const createRoom = useCallback(
    (
      charIds: [CharacterId, CharacterId],
      format: BattleFormat = '2v2',
      turnTimerEnabled = true,
      difficulty: GameDifficulty = 'normal'
    ) => {
      setErrorMsg(null);
      setErrorCode(null);
      setIsJoiningOrCreating(true);
      const msg: ClientWsMessage = {
        type: 'room:create',
        charIds,
        format,
        turnTimerEnabled,
        difficulty,
      };
      if (!sendMessage(msg)) {
        pendingEntryActionRef.current = msg;
        connect();
      }
    },
    [sendMessage, connect]
  );

  const joinRoom = useCallback(
    (
      rawCode: string,
      charIds?: [CharacterId, CharacterId],
      difficulty: GameDifficulty = 'normal'
    ) => {
      const normalized = extractRoomCode(rawCode);
      if (normalized.length < 4) {
        setErrorMsg('請輸入正確的 6 碼房間代碼');
        setErrorCode('INVALID_CODE');
        return;
      }
      setErrorMsg(null);
      setErrorCode(null);
      setIsJoiningOrCreating(true);
      const savedToken =
        roomCodeRef.current === normalized && tokenRef.current
          ? tokenRef.current
          : getSavedTokenForRoom(normalized);
      const msg: ClientWsMessage = {
        type: 'room:join',
        roomCode: normalized,
        playerToken: savedToken,
        charIds,
        difficulty,
      };
      if (!sendMessage(msg)) {
        pendingEntryActionRef.current = msg;
        connect();
      }
    },
    [sendMessage, connect]
  );

  const leaveRoom = useCallback(() => {
    const prevCode = roomCodeRef.current;
    sendMessage({ type: 'room:leave' });
    roomCodeRef.current = null;
    tokenRef.current = null;
    roomVersionRef.current = 0;
    roomMatchSeqRef.current = -1;
    roomPhaseRef.current = null;
    queuedRoomActionsRef.current = [];
    clearSavedRoomSession(prevCode);
    setLastBattleEvent(null);
    setRoom(null);
    setYourSide(null);
    setErrorMsg(null);
    setErrorCode(null);
    setIsJoiningOrCreating(false);
    updateUrlRoomParam(null);
  }, [sendMessage]);

  const refreshRooms = useCallback(() => {
    sendMessage({ type: 'room:list' });
  }, [sendMessage]);

  const updateTeam = useCallback(
    (charIds: [CharacterId, CharacterId]) => {
      sendMessage({ type: 'room:update_team', charIds }, true);
    },
    [sendMessage]
  );

  const draftPick = useCallback(
    (charId: CharacterId) => {
      sendMessage({ type: 'room:draft_pick', charId }, true);
    },
    [sendMessage]
  );

  const resetDraft = useCallback(() => {
    sendMessage({ type: 'room:reset_draft' }, true);
  }, [sendMessage]);

  const updateFormat = useCallback(
    (format: BattleFormat) => {
      sendMessage({ type: 'room:update_format', format }, true);
    },
    [sendMessage]
  );

  const updateTimer = useCallback(
    (enabled: boolean) => {
      sendMessage({ type: 'room:update_timer', enabled }, true);
    },
    [sendMessage]
  );

  const setReady = useCallback(
    (ready: boolean) => {
      sendMessage({ type: 'room:set_ready', ready }, true);
    },
    [sendMessage]
  );

  const backToSelect = useCallback(() => {
    const sent = sendMessage({ type: 'room:back_to_select' }, true);
    if (!sent) {
      retryCountRef.current = 0;
      connect();
    } else if (wsRef.current) {
      sendHealthPing(wsRef.current, 2200);
    }
  }, [sendMessage, connect, sendHealthPing]);

  const voteRematch = useCallback(() => {
    const sent = sendMessage({ type: 'room:rematch_vote' }, true);
    if (!sent) {
      retryCountRef.current = 0;
      connect();
    } else if (wsRef.current) {
      sendHealthPing(wsRef.current, 2200);
    }
  }, [sendMessage, connect, sendHealthPing]);

  const selectTarget = useCallback(
    (targetId: CombatantId, battlefield?: 'main' | 'negative') => {
      sendMessage({ type: 'game:select_target', targetId, battlefield }, true);
    },
    [sendMessage]
  );

  const selectAllyTarget = useCallback(
    (targetId: FighterId) => {
      sendMessage({ type: 'game:select_ally_target', targetId }, true);
    },
    [sendMessage]
  );

  const swapPositions = useCallback(
    (fighterId: FighterId) => {
      sendMessage({ type: 'game:swap_positions', fighterId }, true);
    },
    [sendMessage]
  );

  const passTurn = useCallback(
    (fighterId: CombatantId) => {
      sendMessage({ type: 'game:pass_turn', fighterId }, true);
    },
    [sendMessage]
  );

  const playOnlineCard = useCallback(
    (
      fighterId: CombatantId,
      cardUid: string,
      targetId?: CombatantId,
      guessedDefId?: LuoGuessDefId,
      burialSealCount?: number,
      capacitorChoice?: CapacitorChoice,
      targetBattlefield?: 'main' | 'negative'
    ) => {
      sendMessage(
        {
          type: 'game:play_card',
          fighterId,
          cardUid,
          targetId,
          guessedDefId,
          burialSealCount,
          capacitorChoice,
          targetBattlefield,
        },
        true
      );
    },
    [sendMessage]
  );

  const discardOnlineCard = useCallback(
    (fighterId: CombatantId, cardUidsOrUid: string | string[]) => {
      const cardUids = Array.isArray(cardUidsOrUid) ? cardUidsOrUid : [cardUidsOrUid];
      if (cardUids.length === 0) return;
      sendMessage(
        { type: 'game:discard_card', fighterId, cardUid: cardUids[0], cardUids },
        true
      );
    },
    [sendMessage]
  );

  const submitShulkVision = useCallback(
    (fighterId: FighterId, targetId: FighterId, visionType: ShulkVisionType) => {
      sendMessage({ type: 'game:shulk_vision', fighterId, targetId, visionType }, true);
    },
    [sendMessage]
  );

  const submitAilanImprison = useCallback(
    (fighterId: FighterId, targetId: FighterId) => {
      sendMessage({ type: 'game:ailan_imprison', fighterId, targetId }, true);
    },
    [sendMessage]
  );

  const clearError = useCallback(() => {
    setErrorMsg(null);
    setErrorCode(null);
  }, []);

  const clearNotice = useCallback(() => setNoticeMsg(null), []);

  return {
    status,
    room,
    yourSide,
    errorMsg,
    errorCode,
    noticeMsg,
    openRooms,
    latencyMs,
    isJoiningOrCreating,
    lastBattleEvent,
    createRoom,
    joinRoom,
    leaveRoom,
    refreshRooms,
    forceReconnect,
    updateTeam,
    draftPick,
    resetDraft,
    updateFormat,
    updateTimer,
    setReady,
    backToSelect,
    voteRematch,
    selectTarget,
    selectAllyTarget,
    swapPositions,
    passTurn,
    playOnlineCard,
    discardOnlineCard,
    submitShulkVision,
    submitAilanImprison,
    clearError,
    clearNotice,
  };
}
