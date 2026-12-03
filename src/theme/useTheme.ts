import { useColorScheme } from 'react-native';
import { useApp } from '@/store/appStore';
import { palettes, type Palette, type ThemeName } from './colors';

export function useTheme(): { name: ThemeName; c: Palette } {
  const system = useColorScheme();
  const pref = useApp((s) => s.settings.theme);
  const name: ThemeName = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  return { name, c: palettes[name] };
}
