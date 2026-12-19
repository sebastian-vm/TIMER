/** @jest-environment node */
import { createNodeDb } from '../test/nodeDb';
import { migrate, MIGRATIONS } from '@/data/migrations';
import { createProfilesRepo } from '@/data/profilesRepo';
import { createSettingsRepo } from '@/data/settingsRepo';
import { exportBackup, importBackup, parseBackup } from '@/data/backup';
import { buildPhases, exerciseNameFor, nextWorkPhase, phaseTitle, type TimerConfig } from '@/domain/timerEngine';
import { timerConfigSchema } from '@/domain/validation';

const cfg: TimerConfig = { rounds: 2, setsPerRound: 3, workSec: 30, restSetSec: 10, restRoundSec: 60, prepareSec: 5 };
const base = { ...cfg, countdownFromSec: null, isFavorite: false, tags: [] as string[] };

describe('lista de ejercicios', () => {
  it('asigna el nombre a cada ejercicio y repite la lista si es más corta', () => {
    expect(exerciseNameFor(['A', 'B'], 1)).toBe('A');
    expect(exerciseNameFor(['A', 'B'], 3)).toBe('A');
    expect(exerciseNameFor([], 1)).toBeNull();
    const work = buildPhases({ ...cfg, exercises: ['Sentadillas', 'Flexiones'] }).filter((p) => p.kind === 'work');
    expect(work.map((p) => p.exercise)).toEqual(['Sentadillas', 'Flexiones', 'Sentadillas', 'Sentadillas', 'Flexiones', 'Sentadillas']);
  });

  it('sin lista usa "Ejercicio" y en los descansos sabe cuál sigue', () => {
    const plain = buildPhases(cfg);
    expect(phaseTitle(plain[1])).toBe('Ejercicio');
    const named = buildPhases({ ...cfg, exercises: ['Sentadillas', 'Flexiones'] });
    const restIdx = named.findIndex((p) => p.kind === 'rest');
    expect(nextWorkPhase(named, restIdx)?.exercise).toBe('Flexiones');
    expect(phaseTitle(named[restIdx])).toBe('Descanso');
  });

  it('valida nombres vacíos o muy largos y acepta configuraciones viejas sin lista', () => {
    expect(timerConfigSchema.safeParse({ ...cfg, exercises: ['  '] }).success).toBe(false);
    expect(timerConfigSchema.safeParse({ ...cfg, exercises: ['x'.repeat(31)] }).success).toBe(false);
    const old = timerConfigSchema.parse(cfg);
    expect(old.exercises).toEqual([]);
  });

  it('migra una base v1 existente sin perder perfiles', async () => {
    const db = createNodeDb();
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync(MIGRATIONS[0]);
    await db.execAsync('PRAGMA user_version = 1');
    await db.runAsync(
      `INSERT INTO profiles (id, name, rounds, sets_per_round, work_sec, rest_set_sec, rest_round_sec, prepare_sec,
        countdown_from_sec, is_favorite, created_at, updated_at) VALUES ('p1','Viejo',3,4,40,20,60,10,NULL,0,'2026-01-01','2026-01-01')`,
      [],
    );
    await migrate(db);
    const p = await createProfilesRepo(db).get('p1');
    expect(p?.exercises).toEqual([]);
  });

  it('guarda la lista en perfiles, última configuración y respaldo', async () => {
    const db = createNodeDb();
    await migrate(db);
    const profiles = createProfilesRepo(db);
    const p = await profiles.create({ ...base, name: 'Circuito', exercises: ['Burpees', 'Plancha'] });
    expect(p.exercises).toEqual(['Burpees', 'Plancha']);
    const u = await profiles.update(p.id, { ...base, name: 'Circuito', exercises: ['Plancha'] });
    expect(u.exercises).toEqual(['Plancha']);

    const settings = createSettingsRepo(db);
    await settings.saveLastConfig({ ...cfg, exercises: ['Saltos'] });
    expect((await settings.loadLastConfig())?.exercises).toEqual(['Saltos']);

    const file = JSON.stringify(await exportBackup(db));
    const db2 = createNodeDb();
    await migrate(db2);
    await importBackup(db2, parseBackup(file), 'replace');
    expect((await createProfilesRepo(db2).list())[0].exercises).toEqual(['Plancha']);
  });
});
