import type { Db } from './types';

/** Cada posición es una versión del esquema. Nunca edites una migración publicada: agrega otra. */
export const MIGRATIONS: string[] = [
  `
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 40),
    rounds INTEGER NOT NULL CHECK (rounds BETWEEN 1 AND 99),
    sets_per_round INTEGER NOT NULL CHECK (sets_per_round BETWEEN 1 AND 99),
    work_sec INTEGER NOT NULL CHECK (work_sec BETWEEN 5 AND 3600),
    rest_set_sec INTEGER NOT NULL CHECK (rest_set_sec BETWEEN 0 AND 1800),
    rest_round_sec INTEGER NOT NULL CHECK (rest_round_sec BETWEEN 0 AND 1800),
    prepare_sec INTEGER NOT NULL CHECK (prepare_sec BETWEEN 0 AND 60),
    countdown_from_sec INTEGER CHECK (countdown_from_sec IS NULL OR countdown_from_sec BETWEEN 0 AND 10),
    is_favorite INTEGER NOT NULL DEFAULT 0 CHECK (is_favorite IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_profiles_name ON profiles(name);

  CREATE TABLE IF NOT EXISTS tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(name)) BETWEEN 1 AND 20)
  );

  CREATE TABLE IF NOT EXISTS profile_tags (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (profile_id, tag_id)
  );

  CREATE TABLE IF NOT EXISTS workout_sessions (
    id TEXT PRIMARY KEY NOT NULL,
    profile_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    profile_name TEXT NOT NULL,
    started_at TEXT NOT NULL,
    ended_at TEXT NOT NULL,
    rounds_done INTEGER NOT NULL CHECK (rounds_done >= 0),
    sets_done INTEGER NOT NULL CHECK (sets_done >= 0),
    work_total_sec INTEGER NOT NULL CHECK (work_total_sec >= 0),
    status TEXT NOT NULL CHECK (status IN ('completed', 'stopped'))
  );
  CREATE INDEX IF NOT EXISTS idx_sessions_started ON workout_sessions(started_at);

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  );
  `,
  // v2: lista de nombres de ejercicios del perfil (JSON).
  `
  ALTER TABLE profiles ADD COLUMN exercises TEXT NOT NULL DEFAULT '[]';
  `,
];

export async function migrate(db: Db): Promise<number> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  let version = row?.user_version ?? 0;
  while (version < MIGRATIONS.length) {
    const sql = MIGRATIONS[version];
    const next = version + 1;
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${next}`);
    });
    version = next;
  }
  return version;
}

export const SCHEMA_VERSION = MIGRATIONS.length;
