/** Subconjunto de la API de expo-sqlite que usa la app (permite probar con otro motor SQLite). */
export type SqlParam = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: SqlParam[]): Promise<{ changes: number; lastInsertRowId: number }>;
  getAllAsync<T>(sql: string, params: SqlParam[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params: SqlParam[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface Profile {
  id: string;
  name: string;
  rounds: number;
  setsPerRound: number;
  workSec: number;
  restSetSec: number;
  restRoundSec: number;
  prepareSec: number;
  exercises: string[];
  countdownFromSec: number | null;
  isFavorite: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutSession {
  id: string;
  profileId: string | null;
  profileName: string;
  startedAt: string;
  endedAt: string;
  roundsDone: number;
  setsDone: number;
  workTotalSec: number;
  status: 'completed' | 'stopped';
}

export interface AppSettings {
  theme: 'system' | 'dark' | 'light';
  countdownFromSec: number;
  countdownInRest: boolean;
  announcePhases: boolean;
  voiceCommands: boolean;
  sound: boolean;
  vibration: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  countdownFromSec: 5,
  countdownInRest: true,
  announcePhases: true,
  voiceCommands: false,
  sound: true,
  vibration: true,
};

export class AppError extends Error {
  constructor(message: string, public readonly code: 'validation' | 'duplicate' | 'not_found' | 'backup' | 'db') {
    super(message);
  }
}
