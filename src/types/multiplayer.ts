import type {
  BattleFormat,
  BattleState,
  CapacitorChoice,
  CardInstance,
  CharacterId,
  CombatAudioEvent,
  CombatantId,
  FighterId,
  FloatingEffect,
  GameDifficulty,
  LuoGuessDefId,
  PlayerSide,
  ShulkVisionType,
} from './game.ts';

export type MatchMode = 'HUMAN' | 'AI' | 'ONLINE';

export interface RoomSummary {
  roomCode: string;
  format: BattleFormat;
  difficulty: GameDifficulty;
  leftCharIds: [CharacterId, CharacterId];
  hasLeft: boolean;
  hasRight: boolean;
  createdAt: number;
}

export interface DraftState {
  firstSide: PlayerSide;
  /** Strictly alternating 4-pick order: [A, B, A, B] */
  order: [PlayerSide, PlayerSide, PlayerSide, PlayerSide];
  /** 0..3 = current pick index; 4 = draft complete */
  step: number;
  leftPicks: [CharacterId | null, CharacterId | null];
  rightPicks: [CharacterId | null, CharacterId | null];
}

export interface RoomPublicState {
  roomCode: string;
  version: number;
  matchSeq: number;
  phase: 'SELECT' | 'BATTLE';
  format: BattleFormat;
  difficulty: GameDifficulty;
  leftConnected: boolean;
  rightConnected: boolean;
  leftCharIds: [CharacterId, CharacterId];
  rightCharIds: [CharacterId, CharacterId];
  leftReady: boolean;
  rightReady: boolean;
  draft: DraftState | null;
  rematchVotes: {
    left: boolean;
    right: boolean;
  };
  turnTimerEnabled: boolean;
  battle: BattleState | null;
}

export interface BattleEventMeta {
  fighterId: CombatantId;
  targetId: CombatantId;
  card: CardInstance;
  weigoBefore: number;
}

export type RoomErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'INVALID_CODE'
  | 'NOT_YOUR_TURN'
  | 'ACTION_INVALID';

export type ClientWsMessage =
  | {
      type: 'room:create';
      charIds?: [CharacterId, CharacterId];
      format?: BattleFormat;
      difficulty?: GameDifficulty;
      turnTimerEnabled?: boolean;
    }
  | {
      type: 'room:join';
      roomCode: string;
      playerToken?: string;
      charIds?: [CharacterId, CharacterId];
      difficulty?: GameDifficulty;
    }
  | {
      type: 'room:list';
    }
  | {
      type: 'room:update_team';
      charIds: [CharacterId, CharacterId];
    }
  | {
      type: 'room:draft_pick';
      charId: CharacterId;
    }
  | {
      type: 'room:reset_draft';
    }
  | {
      type: 'room:update_format';
      format: BattleFormat;
    }
  | {
      type: 'room:update_timer';
      enabled: boolean;
    }
  | {
      type: 'room:set_ready';
      ready: boolean;
    }
  | {
      type: 'room:back_to_select';
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:rematch_vote';
    }
  | {
      type: 'game:select_target';
      targetId: CombatantId;
      battlefield?: 'main' | 'negative';
    }
  | {
      type: 'game:select_ally_target';
      targetId: FighterId;
    }
  | {
      type: 'game:swap_positions';
      fighterId: FighterId;
    }
  | {
      type: 'game:play_card';
      fighterId: CombatantId;
      cardUid: string;
      targetId?: CombatantId;
      targetBattlefield?: 'main' | 'negative';
      guessedDefId?: LuoGuessDefId;
      burialSealCount?: number;
      capacitorChoice?: CapacitorChoice;
    }
  | {
      type: 'game:discard_card';
      fighterId: CombatantId;
      cardUid: string;
      cardUids?: string[];
    }
  | {
      type: 'game:pass_turn';
      fighterId: CombatantId;
    }
  | {
      type: 'game:shulk_vision';
      fighterId: FighterId;
      targetId: FighterId;
      visionType: ShulkVisionType;
    }
  | {
      type: 'game:ailan_imprison';
      fighterId: FighterId;
      targetId: FighterId;
    }
  | {
      type: 'ping';
      ts?: number;
    };

export type ServerWsMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      yourSide: PlayerSide;
      playerToken: string;
      reclaimed?: boolean;
      room: RoomPublicState;
    }
  | {
      type: 'room:state';
      room: RoomPublicState;
    }
  | {
      type: 'room:list';
      rooms: RoomSummary[];
    }
  | {
      type: 'room:notice';
      message: string;
    }
  | {
      type: 'battle:event';
      room: RoomPublicState;
      effects: FloatingEffect[];
      soundHint: 'slash' | 'heavySlash' | 'parry' | 'buff' | 'ko';
      audioEvents?: CombatAudioEvent[];
      playedBy?: BattleEventMeta;
    }
  | {
      type: 'room:error';
      message: string;
      code?: RoomErrorCode;
    }
  | {
      type: 'pong';
      ts?: number;
    };
