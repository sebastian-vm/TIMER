// Adaptador de pruebas: implementa la interfaz Db con el SQLite integrado de Node (node:sqlite).
// Permite probar las consultas SQL reales de la app sin un teléfono.
import type { Db, SqlParam } from '@/data/types';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');

export function createNodeDb(): Db & { close(): void } {
  const db = new DatabaseSync(':memory:');
  let depth = 0;
  return {
    async execAsync(sql: string) {
      db.exec(sql);
    },
    async runAsync(sql: string, params: SqlParam[]) {
      const r = db.prepare(sql).run(...params);
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getAllAsync<T>(sql: string, params: SqlParam[]) {
      return db.prepare(sql).all(...params) as T[];
    },
    async getFirstAsync<T>(sql: string, params: SqlParam[]) {
      return (db.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async withTransactionAsync(task: () => Promise<void>) {
      const sp = `sp${depth++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try {
        await task();
        db.exec(`RELEASE ${sp}`);
      } catch (e) {
        db.exec(`ROLLBACK TO ${sp}; RELEASE ${sp}`);
        throw e;
      } finally {
        depth--;
      }
    },
    close() {
      db.close();
    },
  };
}
