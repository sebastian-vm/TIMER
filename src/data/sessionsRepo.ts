import { uuid } from './id';
import type { Db, SqlParam, WorkoutSession } from './types';

interface Row {
  id: string;
  profile_id: string | null;
  profile_name: string;
  started_at: string;
  ended_at: string;
  rounds_done: number;
  sets_done: number;
  work_total_sec: number;
  status: 'completed' | 'stopped';
}

const fromRow = (r: Row): WorkoutSession => ({
  id: r.id,
  profileId: r.profile_id,
  profileName: r.profile_name,
  startedAt: r.started_at,
  endedAt: r.ended_at,
  roundsDone: r.rounds_done,
  setsDone: r.sets_done,
  workTotalSec: r.work_total_sec,
  status: r.status,
});

export function createSessionsRepo(db: Db) {
  return {
    async add(s: Omit<WorkoutSession, 'id'> & { id?: string }): Promise<WorkoutSession> {
      const id = s.id ?? uuid();
      await db.runAsync(
        `INSERT INTO workout_sessions (id, profile_id, profile_name, started_at, ended_at, rounds_done,
           sets_done, work_total_sec, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, s.profileId, s.profileName.slice(0, 60), s.startedAt, s.endedAt, s.roundsDone, s.setsDone,
          s.workTotalSec, s.status],
      );
      return { ...s, id };
    },

    async list(filter: { profileId?: string | null; status?: 'completed' | 'stopped' } = {}): Promise<WorkoutSession[]> {
      const where: string[] = [];
      const params: SqlParam[] = [];
      if (filter.profileId) {
        where.push('profile_id = ?');
        params.push(filter.profileId);
      }
      if (filter.status) {
        where.push('status = ?');
        params.push(filter.status);
      }
      const rows = await db.getAllAsync<Row>(
        `SELECT * FROM workout_sessions ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
         ORDER BY started_at DESC LIMIT 500`,
        params,
      );
      return rows.map(fromRow);
    },

    async remove(id: string): Promise<void> {
      await db.runAsync('DELETE FROM workout_sessions WHERE id = ?', [id]);
    },

    async clear(): Promise<void> {
      await db.runAsync('DELETE FROM workout_sessions', []);
    },
  };
}

export type SessionsRepo = ReturnType<typeof createSessionsRepo>;
