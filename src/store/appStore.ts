import { create } from 'zustand';
import type { TimerConfig } from '@/domain/timerEngine';
import { DEFAULT_CONFIG } from '@/domain/validation';
import { getDb } from '@/data/database';
import { createProfilesRepo, type ProfilesRepo } from '@/data/profilesRepo';
import { createSessionsRepo, type SessionsRepo } from '@/data/sessionsRepo';
import { createSettingsRepo, type SettingsRepo } from '@/data/settingsRepo';
import { DEFAULT_SETTINGS, type AppSettings, type Db } from '@/data/types';

export interface ActiveRun {
  config: TimerConfig;
  profileId: string | null;
  profileName: string;
  countdownFromSec: number | null;
}

export interface LoadedProfile {
  id: string;
  name: string;
  countdownFromSec: number | null;
}

export type ToastKind = 'success' | 'error' | 'info';

interface Repos {
  db: Db;
  profiles: ProfilesRepo;
  sessions: SessionsRepo;
  settings: SettingsRepo;
}

interface AppState {
  status: 'loading' | 'ready' | 'error';
  loadError: string | null;
  repos: Repos | null;
  settings: AppSettings;
  config: TimerConfig;
  activeRun: ActiveRun | null;
  /** Perfil cargado en la pantalla Timer (se suelta si el usuario cambia algún valor). */
  loadedProfile: LoadedProfile | null;
  /** Cambia cada vez que se crean, editan o borran perfiles (para refrescar listas). */
  profilesVersion: number;
  toast: { id: number; message: string; kind: ToastKind } | null;

  init(): Promise<void>;
  setConfig(c: TimerConfig): void;
  loadProfile(p: LoadedProfile, c: TimerConfig): void;
  updateSettings(patch: Partial<AppSettings>): Promise<void>;
  startRun(run: ActiveRun): void;
  bumpProfiles(): void;
  showToast(message: string, kind?: ToastKind): void;
  hideToast(): void;
}

export const useApp = create<AppState>((set, get) => ({
  status: 'loading',
  loadError: null,
  repos: null,
  settings: DEFAULT_SETTINGS,
  config: DEFAULT_CONFIG,
  activeRun: null,
  loadedProfile: null,
  profilesVersion: 0,
  toast: null,

  async init() {
    set({ status: 'loading', loadError: null });
    try {
      const db = await getDb();
      const repos: Repos = {
        db,
        profiles: createProfilesRepo(db),
        sessions: createSessionsRepo(db),
        settings: createSettingsRepo(db),
      };
      const [settings, last] = await Promise.all([repos.settings.load(), repos.settings.loadLastConfig()]);
      set({ repos, settings, config: last ?? DEFAULT_CONFIG, status: 'ready' });
    } catch (e) {
      set({
        status: 'error',
        loadError: 'No se pudo abrir la base de datos del teléfono. ' + (e instanceof Error ? e.message : ''),
      });
    }
  },

  setConfig(c) {
    set({ config: c, loadedProfile: null });
    get().repos?.settings.saveLastConfig(c).catch(() => {});
  },

  loadProfile(p, c) {
    set({ config: c, loadedProfile: p });
    get().repos?.settings.saveLastConfig(c).catch(() => {});
  },

  async updateSettings(patch) {
    const repos = get().repos;
    const prev = get().settings;
    set({ settings: { ...prev, ...patch } }); // respuesta inmediata en pantalla
    if (!repos) return;
    try {
      const saved = await repos.settings.save(patch);
      set({ settings: saved });
    } catch {
      set({ settings: prev });
      get().showToast('No se pudo guardar el ajuste.', 'error');
    }
  },

  startRun(run) {
    set({ activeRun: run });
  },

  bumpProfiles() {
    set((s) => ({ profilesVersion: s.profilesVersion + 1 }));
  },

  showToast(message, kind = 'success') {
    set({ toast: { id: Date.now(), message, kind } });
  },

  hideToast() {
    set({ toast: null });
  },
}));
