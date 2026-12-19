import { profileInputSchema, timerConfigSchema, toFieldErrors, DEFAULT_CONFIG } from '@/domain/validation';

describe('validaciones', () => {
  it('acepta la configuración por defecto', () => {
    expect(timerConfigSchema.safeParse(DEFAULT_CONFIG).success).toBe(true);
  });
  it('rechaza valores fuera de rango con mensajes en español', () => {
    const r = timerConfigSchema.safeParse({ ...DEFAULT_CONFIG, rounds: 0, workSec: 4, restSetSec: 2000 });
    expect(r.success).toBe(false);
    if (!r.success) {
      const e = toFieldErrors(r.error);
      expect(e.rounds).toBe('Rondas: mínimo 1.');
      expect(e.workSec).toBe('Tiempo ejercicio: mínimo 5.');
      expect(e.restSetSec).toBe('Descanso entre ejercicios: máximo 1800.');
    }
  });
  it('rechaza decimales', () => {
    expect(timerConfigSchema.safeParse({ ...DEFAULT_CONFIG, rounds: 2.5 }).success).toBe(false);
  });
  it('exige nombre de perfil y limita su largo', () => {
    const base = { ...DEFAULT_CONFIG, countdownFromSec: null, isFavorite: false, tags: [] };
    expect(profileInputSchema.safeParse({ ...base, name: '   ' }).success).toBe(false);
    expect(profileInputSchema.safeParse({ ...base, name: 'x'.repeat(41) }).success).toBe(false);
    const ok = profileInputSchema.safeParse({ ...base, name: '  Tabata  ' });
    expect(ok.success && ok.data.name).toBe('Tabata');
  });
});
