import type { AdventureClimateProfile, CharacterId } from './game';

export interface AdventureStageDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  accentColor: string;
  climateProfile: AdventureClimateProfile;
  climateRulesText: string[];
  stageRulesText?: string[];
  enemyPool: CharacterId[];
  fixedEnemies?: [CharacterId, CharacterId];
  allowedPlayerChars?: CharacterId[];
  disallowedPlayerChars?: CharacterId[];
  enemyBaseSpeedBonus?: number;
  enemyAtkBonus?: number;
  isFinale?: boolean;
  hideEnemiesBeforeBattle?: boolean;
}

export interface AdventureStageAssignment {
  stage: AdventureStageDefinition;
  enemies: [CharacterId, CharacterId];
}

export interface AdventureStageRoundRecord {
  stageIndex: number;
  stageId: string;
  stageName: string;
  rounds: number;
  cleared: boolean;
}

export interface AdventureRunState {
  runId: string;
  stages: AdventureStageAssignment[];
  currentStageIndex: number;
  clearedStages: number;
  retriesRemaining: number;
  failuresCount: number;
  lastStageFailedRetry?: {
    stageIndex: number;
    stageName: string;
    retriesRemaining: number;
    attemptNumber: number;
  } | null;
  usedCharacters: CharacterId[];
  lastUsedStageByChar?: Partial<Record<CharacterId, number>>;
  stageRoundRecords?: AdventureStageRoundRecord[];
  totalRounds: number;
  status: 'IN_PROGRESS' | 'VICTORY' | 'DEFEAT';
  failedStageName?: string;
  abortedMidBattle?: boolean;
  autoRecordedEntryId?: string;
  autoRecordedPlayerName?: string;
}

export interface AdventureLeaderboardEntry {
  id: string;
  playerName: string;
  stagesCleared: number;
  totalStages: number;
  clearedAll: boolean;
  failuresCount?: number;
  totalRounds: number;
  stageRoundRecords?: AdventureStageRoundRecord[];
  usedCharacters: CharacterId[];
  failedStageName?: string;
  completedAt: string;
}

export interface AdventureLeaderboardSubmission {
  playerName: string;
  stagesCleared: number;
  totalStages: number;
  clearedAll: boolean;
  failuresCount?: number;
  totalRounds: number;
  stageRoundRecords?: AdventureStageRoundRecord[];
  usedCharacters: CharacterId[];
  failedStageName?: string;
  canRename?: boolean;
}
