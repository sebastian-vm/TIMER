import { z } from 'zod';
import { profileInputSchema } from '@/domain/validation';
import { createProfilesRepo } from './profilesRepo';
import { createSessionsRepo } from './sessionsRepo';
import { createSettingsRepo, settingsSchema } from './settingsRepo';
import { SCHEMA_VERSION } from './migrations';
import { AppError, type Db } from './types';

export const BACKUP_APP_ID = 'timer-gym-backup';

const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Fecha inválida');

const backupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  schemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
  exportedAt: isoDate,
  profiles: z
    .array(
      profileInputSchema.extend({
        id: z.string().min(1).max(64),
        createdAt: isoDate,
        updatedAt: isoDate,
      }),
    )
    .max(5000),
  sessions: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        profileId: z.string().max(64).nullable(),
        profileName: z.string().min(1).max(60),
        startedAt: isoDate,
        endedAt: isoDate,
        roundsDone: z.number().int().min(0),
        setsDone: z.number().int().min(0),
        workTotalSec: z.number().int().min(0),
        status: z.enum(['completed', 'stopped']),
      }),
    )
    .max(50000),
  settings: settingsSchema.partial(),
});

export type BackupFile = z.infer<typeof backupSchema>;

export async function exportBackup(db: Db): Promise<BackupFile> {
  const profiles = await createProfilesRepo(db).list();
  const sessions = await createSessionsRepo(db).list();
  const settings = await createSettingsRepo(db).load();
  return {
    app: BACKUP_APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    profiles,
    sessions,
    settings,
  };
}

export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new AppError('El archivo no es un respaldo válido de TIMER (no es JSON).', 'backup');
  }
  const r = backupSchema.safeParse(json);
  if (!r.success) {
    const first = r.error.issues[0];
    if (first?.path[0] === 'app') throw new AppError('Este archivo no es un respaldo de TIMER.', 'backup');
    if (first?.path[0] === 'schemaVersion') {
      throw new AppError('El respaldo es de una versión más nueva de TIMER. Actualiza la app.', 'backup');
    }
    throw new AppError(`El respaldo tiene datos inválidos (${first?.path.join('.')}: ${first?.message}).`, 'backup');
  }
  return r.data;
}

export interface ImportResult {
  profilesAdded: number;
  profilesSkipped: number;
  sessionsAdded: number;
}

/**
 * Importa un respaldo.
 * - `replace`: borra todo y deja exactamente lo del archivo.
 * - `merge`: agrega lo que no existe (mismo id o mismo nombre de perfil se omite).
 */
export async function importBackup(db: Db, data: BackupFile, mode: 'merge' | 'replace'): Promise<ImportResult> {
  const result: ImportResult = { profilesAdded: 0, profilesSkipped: 0, sessionsAdded: 0 };
  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      await db.execAsync('DELETE FROM workout_sessions; DELETE FROM profile_tags; DELETE FROM tags; DELETE FROM profiles; DELETE FROM settings;');
    }
    for (const p of data.profiles) {
      const exists = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM profiles WHERE id = ? OR name = ? COLLATE NOCASE',
        [p.id, p.name.trim()],
      );
      if (exists) {
        result.profilesSkipped++;
        continue;
      }
      await db.runAsync(
        `INSERT INTO profiles (id, name, rounds, sets_per_round, work_sec, rest_set_sec, rest_round_sec,
           prepare_sec, exercises, countdown_from_sec, is_favorite, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [p.id, p.name.trim(), p.rounds, p.setsPerRound, p.workSec, p.restSetSec, p.restRoundSec, p.prepareSec,
          JSON.stringify(p.exercises),
          p.countdownFromSec, p.isFavorite ? 1 : 0, p.createdAt, p.updatedAt],
      );
      for (const t of p.tags) {
        await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [t.trim()]);
        await db.runAsync(
          'INSERT OR IGNORE INTO profile_tags (profile_id, tag_id) SELECT ?, id FROM tags WHERE name = ? COLLATE NOCASE',
          [p.id, t.trim()],
        );
      }
      result.profilesAdded++;
    }
    for (const s of data.sessions) {
      const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM workout_sessions WHERE id = ?', [s.id]);
      if (exists) continue;
      const profileOk = s.profileId
        ? await db.getFirstAsync<{ id: string }>('SELECT id FROM profiles WHERE id = ?', [s.profileId])
        : null;
      await db.runAsync(
        `INSERT INTO workout_sessions (id, profile_id, profile_name, started_at, ended_at, rounds_done,
           sets_done, work_total_sec, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [s.id, profileOk ? s.profileId : null, s.profileName, s.startedAt, s.endedAt, s.roundsDone, s.setsDone,
          s.workTotalSec, s.status],
      );
      result.sessionsAdded++;
    }
    if (mode === 'replace') {
      for (const [key, value] of Object.entries(data.settings)) {
        await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, JSON.stringify(value)]);
      }
    }
  });
  return result;
}
