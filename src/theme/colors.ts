import type { PhaseKind } from '@/domain/timerEngine';

export type ThemeName = 'dark' | 'light';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  onAccent: string;
  danger: string;
  success: string;
  phase: Record<PhaseKind | 'finished', string>;
  onPhase: string;
}

export const palettes: Record<ThemeName, Palette> = {
  dark: {
    background: '#0B0F1A',
    surface: '#161B2E',
    surfaceAlt: '#20273F',
    border: '#2C3452',
    text: '#FFFFFF',
    textMuted: '#A7B0CC',
    accent: '#FF6D00',
    onAccent: '#0B0F1A',
    danger: '#FF3B5C',
    success: '#00E676',
    phase: {
      prepare: '#FFD600',
      work: '#00E676',
      rest: '#00B8FF',
      roundRest: '#B388FF',
      finished: '#FF6D00',
    },
    onPhase: '#0B0F1A',
  },
  light: {
    background: '#F6F7FB',
    surface: '#FFFFFF',
    surfaceAlt: '#ECEEF5',
    border: '#D5D9E6',
    text: '#0B0F1A',
    textMuted: '#4A5373',
    accent: '#FF6D00',
    onAccent: '#0B0F1A',
    danger: '#D50032',
    success: '#00A651',
    phase: {
      prepare: '#FFC400',
      work: '#00C853',
      rest: '#00B0FF',
      roundRest: '#B388FF',
      finished: '#FF6D00',
    },
    onPhase: '#0B0F1A',
  },
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;
