import { profileInputSchema, toFieldErrors, type ProfileInput } from '@/domain/validation';
import { uuid } from './id';
import { AppError, type Db, type Profile, type SqlParam } from './types';

interface ProfileRow {
  id: string;
  name: string;
  rounds: number;
  sets_per_round: number;
  work_sec: number;
  rest_set_sec: number;
  rest_round_sec: number;
  prepare_sec: number;
  exercises: string | null;
  countdown_from_sec: number | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
  tags: string | null;
}

export interface ProfileFilter {
  search?: string;
  tag?: string | null;
  favoritesOnly?: boolean;
}

export class ValidationError extends AppError {
  constructor(public readonly fields: Record<string, string | undefined>) {
    super(Object.values(fields).filter(Boolean)[0] ?? 'Datos inválidos.', 'validation');
  }
}

const SELECT = `
  SELECT p.*, (
    SELECT group_concat(t.name, '\u001f') FROM (
      SELECT t.name FROM profile_tags pt JOIN tags t ON t.id = pt.tag_id
      WHERE pt.profile_id = p.id ORDER BY t.name COLLATE NOCASE
    ) t
  ) AS tags
  FROM profiles p`;

function fromRow(r: ProfileRow): Profile {
  return {
    id: r.id,
    name: r.name,
    rounds: r.rounds,
    setsPerRound: r.sets_per_round,
    workSec: r.work_sec,
    restSetSec: r.rest_set_sec,
    restRoundSec: r.rest_round_sec,
    prepareSec: r.prepare_sec,
    exercises: parseExercises(r.exercises),
    countdownFromSec: r.countdown_from_sec,
    isFavorite: r.is_favorite === 1,
    tags: r.tags ? r.tags.split('\u001f') : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function parseExercises(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export function validateProfile(input: unknown): ProfileInput {
  const r = profileInputSchema.safeParse(input);
  if (!r.success) throw new ValidationError(toFieldErrors(r.error));
  // Etiquetas sin repetir (sin distinguir mayúsculas)
  const seen = new Set<string>();
  r.data.tags = r.data.tags.filter((t) => {
    const k = t.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return r.data;
}

export function createProfilesRepo(db: Db) {
  async function nameTaken(name: string, exceptId?: string) {
    const row = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM profiles WHERE name = ? COLLATE NOCASE AND id <> ?',
      [name, exceptId ?? ''],
    );
    return row !== null;
  }

  async function setTags(profileId: string, tags: string[]) {
    await db.runAsync('DELETE FROM profile_tags WHERE profile_id = ?', [profileId]);
    for (const name of tags) {
      await db.runAsync('INSERT OR IGNORE INTO tags (name) VALUES (?)', [name]);
      const tag = await db.getFirstAsync<{ id: number }>('SELECT id FROM tags WHERE name = ? COLLATE NOCASE', [name]);
      if (tag) await db.runAsync('INSERT OR IGNORE INTO profile_tags (profile_id, tag_id) VALUES (?, ?)', [profileId, tag.id]);
    }
    // Limpia etiquetas que ya nadie usa
    await db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM profile_tags)', []);
  }

  const repo = {
    async list(filter: ProfileFilter = {}): Promise<Profile[]> {
      const where: string[] = [];
      const params: SqlParam[] = [];
      const q = filter.search?.trim();
      if (q) {
        where.push("p.name LIKE ? ESCAPE '\\'");
        params.push(`%${escapeLike(q)}%`);
      }
      if (filter.favoritesOnly) where.push('p.is_favorite = 1');
      if (filter.tag) {
        where.push(
          'EXISTS (SELECT 1 FROM profile_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.profile_id = p.id AND t.name = ? COLLATE NOCASE)',
        );
        params.push(filter.tag);
      }
      const sql = `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
        ORDER BY p.is_favorite DESC, p.name COLLATE NOCASE`;
      const rows = await db.getAllAsync<ProfileRow>(sql, params);
      return rows.map(fromRow);
    },

    async get(id: string): Promise<Profile | null> {
      const row = await db.getFirstAsync<ProfileRow>(`${SELECT} WHERE p.id = ?`, [id]);
      return row ? fromRow(row) : null;
    },

    async create(input: unknown, opts: { id?: string; now?: string } = {}): Promise<Profile> {
      const data = validateProfile(input);
      if (await nameTaken(data.name)) {
        throw new ValidationError({ name: `Ya existe un perfil llamado "${data.name}".` });
      }
      const id = opts.id ?? uuid();
      const now = opts.now ?? new Date().toISOString();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `INSERT INTO profiles (id, name, rounds, sets_per_round, work_sec, rest_set_sec, rest_round_sec,
             prepare_sec, exercises, countdown_from_sec, is_favorite, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, data.name, data.rounds, data.setsPerRound, data.workSec, data.restSetSec, data.restRoundSec,
            data.prepareSec, JSON.stringify(data.exercises), data.countdownFromSec, data.isFavorite ? 1 : 0, now, now],
        );
        await setTags(id, data.tags);
      });
      return (await repo.get(id))!;
    },

    async update(id: string, input: unknown): Promise<Profile> {
      const data = validateProfile(input);
      const existing = await repo.get(id);
      if (!existing) throw new AppError('El perfil ya no existe.', 'not_found');
      if (await nameTaken(data.name, id)) {
        throw new ValidationError({ name: `Ya existe un perfil llamado "${data.name}".` });
      }
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE profiles SET name = ?, rounds = ?, sets_per_round = ?, work_sec = ?, rest_set_sec = ?,
             rest_round_sec = ?, prepare_sec = ?, exercises = ?, countdown_from_sec = ?, is_favorite = ?, updated_at = ?
           WHERE id = ?`,
          [data.name, data.rounds, data.setsPerRound, data.workSec, data.restSetSec, data.restRoundSec,
            data.prepareSec, JSON.stringify(data.exercises), data.countdownFromSec, data.isFavorite ? 1 : 0, new Date().toISOString(), id],
        );
        await setTags(id, data.tags);
      });
      return (await repo.get(id))!;
    },

    async remove(id: string): Promise<void> {
      await db.withTransactionAsync(async () => {
        const r = await db.runAsync('DELETE FROM profiles WHERE id = ?', [id]);
        if (r.changes === 0) throw new AppError('El perfil ya no existe.', 'not_found');
        await db.runAsync('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM profile_tags)', []);
      });
    },

    async toggleFavorite(id: string): Promise<Profile> {
      const r = await db.runAsync(
        'UPDATE profiles SET is_favorite = 1 - is_favorite, updated_at = ? WHERE id = ?',
        [new Date().toISOString(), id],
      );
      if (r.changes === 0) throw new AppError('El perfil ya no existe.', 'not_found');
      return (await repo.get(id))!;
    },

    async duplicate(id: string): Promise<Profile> {
      const p = await repo.get(id);
      if (!p) throw new AppError('El perfil ya no existe.', 'not_found');
      let n = 2;
      let name = `${p.name.slice(0, 34)} (${n})`;
      while (await nameTaken(name)) name = `${p.name.slice(0, 34)} (${++n})`;
      return repo.create({ ...p, name, isFavorite: false });
    },

    async listTags(): Promise<string[]> {
      const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM tags ORDER BY name COLLATE NOCASE', []);
      return rows.map((r) => r.name);
    },

    async count(): Promise<number> {
      const r = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM profiles', []);
      return r?.n ?? 0;
    },
  };
  return repo;
}

export type ProfilesRepo = ReturnType<typeof createProfilesRepo>;
