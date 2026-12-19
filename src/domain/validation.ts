import { z } from 'zod';

export const LIMITS = {
  rounds: { min: 1, max: 99 },
  setsPerRound: { min: 1, max: 99 },
  workSec: { min: 5, max: 3600 },
  restSetSec: { min: 0, max: 1800 },
  restRoundSec: { min: 0, max: 1800 },
  prepareSec: { min: 0, max: 60 },
  countdownFromSec: { min: 0, max: 10 },
  name: { min: 1, max: 40 },
  tag: { min: 1, max: 20 },
  exercise: { min: 1, max: 30 },
  exercises: { min: 0, max: 99 },
} as const;

const int = (key: keyof typeof LIMITS, label: string) =>
  z
    .number({ error: `${label}: escribe un número.` })
    .int(`${label}: usa un número entero.`)
    .min(LIMITS[key].min, `${label}: mínimo ${LIMITS[key].min}.`)
    .max(LIMITS[key].max, `${label}: máximo ${LIMITS[key].max}.`);

export const exerciseNameSchema = z
  .string()
  .trim()
  .min(1, 'El nombre del ejercicio no puede estar vacío.')
  .max(LIMITS.exercise.max, `El nombre del ejercicio admite máximo ${LIMITS.exercise.max} caracteres.`);

export const timerConfigSchema = z.object({
  rounds: int('rounds', 'Rondas'),
  setsPerRound: int('setsPerRound', 'Ejercicios por ronda'),
  workSec: int('workSec', 'Tiempo ejercicio'),
  restSetSec: int('restSetSec', 'Descanso entre ejercicios'),
  restRoundSec: int('restRoundSec', 'Descanso entre rondas'),
  prepareSec: int('prepareSec', 'Preparación'),
  exercises: z
    .array(exerciseNameSchema)
    .max(LIMITS.exercises.max, `Máximo ${LIMITS.exercises.max} ejercicios.`)
    .default([]),
});

export const profileNameSchema = z
  .string()
  .trim()
  .min(1, 'El nombre es obligatorio.')
  .max(LIMITS.name.max, `El nombre admite máximo ${LIMITS.name.max} caracteres.`);

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, 'La etiqueta no puede estar vacía.')
  .max(LIMITS.tag.max, `La etiqueta admite máximo ${LIMITS.tag.max} caracteres.`);

export const profileInputSchema = timerConfigSchema.extend({
  name: profileNameSchema,
  countdownFromSec: int('countdownFromSec', 'Conteo').nullable(),
  isFavorite: z.boolean(),
  tags: z.array(tagNameSchema).max(10, 'Máximo 10 etiquetas.'),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export type FieldErrors = Partial<Record<string, string>>;

export function toFieldErrors(err: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? '_');
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const DEFAULT_CONFIG = {
  rounds: 3,
  setsPerRound: 4,
  workSec: 40,
  restSetSec: 20,
  restRoundSec: 60,
  prepareSec: 10,
  exercises: [] as string[],
};
