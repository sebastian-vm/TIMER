import { z } from 'zod';
import { timerConfigSchema } from '@/domain/validation';
import type { TimerConfig } from '@/domain/timerEngine';
import { DEFAULT_SETTINGS, type AppSettings, type Db } from './types';

const LAST_CONFIG_KEY = '__last_config';

export const settingsSchema = z.object({
  theme: z.enum(['system', 'dark', 'light']),
  countdownFromSec: z.number().int().min(0).max(10),
  countdownInRest: z.boolean(),
  announcePhases: z.boolean(),
  voiceCommands: z.boolean(),
  sound: z.boolean(),
  vibration: z.boolean(),
});

export function createSettingsRepo(db: Db) {
  return {
    async load(): Promise<AppSettings> {
      const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings', []);
      const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
      for (const r of rows) {
        if (!(r.key in DEFAULT_SETTINGS)) continue;
        try {
          merged[r.key] = JSON.parse(r.value);
        } catch {
          /* valor corrupto: se usa el predeterminado */
        }
      }
      const parsed = settingsSchema.safeParse(merged);
      return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
    },

    async save(patch: Partial<AppSettings>): Promise<AppSettings> {
      const current = await this.load();
      const next = settingsSchema.parse({ ...current, ...patch });
      await db.withTransactionAsync(async () => {
        for (const [key, value] of Object.entries(patch)) {
          await db.runAsync(
            'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            [key, JSON.stringify(value)],
          );
        }
      });
      return next;
    },

    /** Última configuración usada en la pantalla Timer (para no reescribirla cada vez). */
    async loadLastConfig(): Promise<TimerConfig | null> {
      const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [LAST_CONFIG_KEY]);
      if (!row) return null;
      try {
        const r = timerConfigSchema.safeParse(JSON.parse(row.value));
        return r.success ? r.data : null;
      } catch {
        return null;
      }
    },

    async saveLastConfig(config: TimerConfig): Promise<void> {
      const valid = timerConfigSchema.parse(config);
      await db.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [LAST_CONFIG_KEY, JSON.stringify(valid)],
      );
    },
  };
}

export type SettingsRepo = ReturnType<typeof createSettingsRepo>;
