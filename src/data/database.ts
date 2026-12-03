import * as SQLite from 'expo-sqlite';
import { migrate } from './migrations';
import type { Db } from './types';

let dbPromise: Promise<Db> | null = null;

/** Abre (una sola vez) la base de datos local y aplica migraciones. */
export function getDb(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('timer.db');
      await db.execAsync('PRAGMA journal_mode = WAL;');
      const wrapped = db as unknown as Db;
      await migrate(wrapped);
      return wrapped;
    })().catch((e) => {
      dbPromise = null; // permite reintentar
      throw e;
    });
  }
  return dbPromise;
}
