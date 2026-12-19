/** @jest-environment node */
import { createNodeDb } from '../test/nodeDb';
import { migrate, SCHEMA_VERSION } from '@/data/migrations';
import { createProfilesRepo, ValidationError } from '@/data/profilesRepo';
import { createSessionsRepo } from '@/data/sessionsRepo';
import { createSettingsRepo } from '@/data/settingsRepo';
import { exportBackup, importBackup, parseBackup } from '@/data/backup';
import { DEFAULT_SETTINGS } from '@/data/types';

const base = {
  rounds: 3, setsPerRound: 4, workSec: 40, restSetSec: 20, restRoundSec: 60, prepareSec: 10,
  countdownFromSec: null, isFavorite: false, tags: [] as string[],
};

async function setup() {
  const db = createNodeDb();
  await migrate(db);
  return { db, profiles: createProfilesRepo(db), sessions: createSessionsRepo(db), settings: createSettingsRepo(db) };
}

describe('migraciones', () => {
  it('crea el esquema y es idempotente', async () => {
    const db = createNodeDb();
    expect(await migrate(db)).toBe(SCHEMA_VERSION);
    expect(await migrate(db)).toBe(SCHEMA_VERSION);
    const tables = await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name", []);
    expect(tables.map((t) => t.name)).toEqual(
      expect.arrayContaining(['profile_tags', 'profiles', 'settings', 'tags', 'workout_sessions']),
    );
  });
});

describe('perfiles (CRUD)', () => {
  it('crea, consulta, edita y elimina', async () => {
    const { profiles } = await setup();
    const p = await profiles.create({ ...base, name: 'Tabata', tags: ['HIIT', 'Piernas'] });
    expect(p.name).toBe('Tabata');
    expect(p.tags).toEqual(['HIIT', 'Piernas']);
    expect(await profiles.get(p.id)).toEqual(p);

    const u = await profiles.update(p.id, { ...base, name: 'Tabata 2', workSec: 20, tags: ['HIIT'] });
    expect(u.workSec).toBe(20);
    expect(u.tags).toEqual(['HIIT']);
    expect(await profiles.listTags()).toEqual(['HIIT']); // "Piernas" sin uso se limpia

    await profiles.remove(p.id);
    expect(await profiles.get(p.id)).toBeNull();
    expect(await profiles.listTags()).toEqual([]);
  });

  it('no permite nombres repetidos (sin distinguir mayúsculas)', async () => {
    const { profiles } = await setup();
    await profiles.create({ ...base, name: 'Fuerza' });
    await expect(profiles.create({ ...base, name: 'fuerza' })).rejects.toBeInstanceOf(ValidationError);
    await expect(profiles.create({ ...base, name: 'fuerza' })).rejects.toThrow('Ya existe un perfil llamado "fuerza".');
  });

  it('valida los datos antes de guardar', async () => {
    const { profiles } = await setup();
    await expect(profiles.create({ ...base, name: '', rounds: 0 })).rejects.toMatchObject({
      fields: { name: 'El nombre es obligatorio.', rounds: 'Rondas: mínimo 1.' },
    });
  });

  it('la base de datos rechaza valores inválidos aunque se salte la validación', async () => {
    const { db } = await setup();
    await expect(
      db.runAsync(
        "INSERT INTO profiles VALUES ('x','Mal',0,1,30,0,0,0,NULL,0,'2026-01-01','2026-01-01','[]')", []),
    ).rejects.toThrow(/CHECK/);
  });

  it('busca por nombre, filtra por etiqueta y favoritos', async () => {
    const { profiles } = await setup();
    const a = await profiles.create({ ...base, name: 'Piernas HIIT', tags: ['Piernas'] });
    await profiles.create({ ...base, name: 'Brazos', tags: ['Tren superior'] });
    await profiles.create({ ...base, name: 'Core 100%', tags: ['Piernas'] });
    await profiles.toggleFavorite(a.id);

    expect((await profiles.list({ search: 'hiit' })).map((p) => p.name)).toEqual(['Piernas HIIT']);
    expect((await profiles.list({ search: '100%' })).map((p) => p.name)).toEqual(['Core 100%']);
    expect((await profiles.list({ search: '%' })).map((p) => p.name)).toEqual(['Core 100%']);
    expect((await profiles.list({ tag: 'piernas' })).map((p) => p.name)).toEqual(['Piernas HIIT', 'Core 100%']);
    expect((await profiles.list({ favoritesOnly: true })).map((p) => p.name)).toEqual(['Piernas HIIT']);
    // Favoritos primero
    expect((await profiles.list())[0].name).toBe('Piernas HIIT');
  });

  it('duplica con un nombre libre', async () => {
    const { profiles } = await setup();
    const a = await profiles.create({ ...base, name: 'EMOM' });
    const b = await profiles.duplicate(a.id);
    const c = await profiles.duplicate(a.id);
    expect([b.name, c.name]).toEqual(['EMOM (2)', 'EMOM (3)']);
  });

  it('avisa si el perfil ya no existe', async () => {
    const { profiles } = await setup();
    await expect(profiles.remove('nope')).rejects.toThrow('El perfil ya no existe.');
    await expect(profiles.update('nope', { ...base, name: 'X' })).rejects.toThrow('El perfil ya no existe.');
  });
});

describe('historial', () => {
  it('relaciona sesiones con perfiles y conserva el historial al borrar el perfil', async () => {
    const { profiles, sessions } = await setup();
    const p = await profiles.create({ ...base, name: 'Tabata' });
    await sessions.add({
      profileId: p.id, profileName: p.name, startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:20:00Z',
      roundsDone: 3, setsDone: 12, workTotalSec: 480, status: 'completed',
    });
    await sessions.add({
      profileId: null, profileName: 'Rápido', startedAt: '2026-12-02T10:00:00Z', endedAt: '2026-12-02T10:05:00Z',
      roundsDone: 1, setsDone: 2, workTotalSec: 80, status: 'stopped',
    });
    expect((await sessions.list()).map((s) => s.profileName)).toEqual(['Rápido', 'Tabata']);
    expect(await sessions.list({ profileId: p.id })).toHaveLength(1);
    expect(await sessions.list({ status: 'stopped' })).toHaveLength(1);

    await profiles.remove(p.id);
    const kept = await sessions.list();
    expect(kept).toHaveLength(2);
    expect(kept[1].profileId).toBeNull();
    expect(kept[1].profileName).toBe('Tabata');
  });
});

describe('ajustes', () => {
  it('usa valores por defecto (conteo en 5 s) y guarda cambios', async () => {
    const { settings } = await setup();
    expect(await settings.load()).toEqual(DEFAULT_SETTINGS);
    expect((await settings.load()).countdownFromSec).toBe(5);
    await settings.save({ countdownFromSec: 3, theme: 'light' });
    expect(await settings.load()).toMatchObject({ countdownFromSec: 3, theme: 'light' });
    await expect(settings.save({ countdownFromSec: 11 })).rejects.toThrow();
  });
});

describe('respaldo', () => {
  it('exporta e importa (reemplazar) sin perder datos', async () => {
    const src = await setup();
    const p = await src.profiles.create({ ...base, name: 'Tabata', tags: ['HIIT'], isFavorite: true });
    await src.sessions.add({
      profileId: p.id, profileName: 'Tabata', startedAt: '2026-12-01T10:00:00Z', endedAt: '2026-12-01T10:20:00Z',
      roundsDone: 3, setsDone: 12, workTotalSec: 480, status: 'completed',
    });
    await src.settings.save({ countdownFromSec: 7 });
    const text = JSON.stringify(await exportBackup(src.db));

    const dst = await setup();
    await dst.profiles.create({ ...base, name: 'Se borra' });
    const r = await importBackup(dst.db, parseBackup(text), 'replace');
    expect(r).toEqual({ profilesAdded: 1, profilesSkipped: 0, sessionsAdded: 1 });
    expect((await dst.profiles.list()).map((x) => x.name)).toEqual(['Tabata']);
    expect((await dst.profiles.list())[0]).toEqual(p);
    expect((await dst.sessions.list())[0].profileId).toBe(p.id);
    expect((await dst.settings.load()).countdownFromSec).toBe(7);
  });

  it('fusionar omite perfiles con el mismo nombre', async () => {
    const src = await setup();
    await src.profiles.create({ ...base, name: 'Tabata' });
    await src.profiles.create({ ...base, name: 'Nuevo' });
    const data = parseBackup(JSON.stringify(await exportBackup(src.db)));
    const dst = await setup();
    await dst.profiles.create({ ...base, name: 'tabata' });
    const r = await importBackup(dst.db, data, 'merge');
    expect(r.profilesAdded).toBe(1);
    expect(r.profilesSkipped).toBe(1);
    expect(await dst.profiles.count()).toBe(2);
  });

  it('rechaza archivos que no son respaldos o vienen alterados', () => {
    expect(() => parseBackup('hola')).toThrow('no es JSON');
    expect(() => parseBackup('{"app":"otra"}')).toThrow('no es un respaldo de TIMER');
    const bad = { app: 'timer-gym-backup', schemaVersion: 1, exportedAt: '2026-12-01T00:00:00Z',
      profiles: [{ ...base, id: 'a', name: 'X', rounds: 500, createdAt: '2026-12-01', updatedAt: '2026-12-01' }],
      sessions: [], settings: {} };
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('profiles.0.rounds');
    expect(() => parseBackup(JSON.stringify({ ...bad, profiles: [], schemaVersion: 99 }))).toThrow('versión más nueva');
  });
});
