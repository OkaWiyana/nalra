import { useColorScheme } from 'react-native';
import { useFinanceStore } from '../store/useFinanceStore';
import {
  darkThemeColors,
  lightThemeColors,
  type ThemeColors,
} from './tokens';

export function useTheme(): ThemeColors {
  const themeMode = useFinanceStore((s) => s.themeMode);
  const systemScheme = useColorScheme();
  const isDark =
    themeMode === 'dark' || (themeMode === 'system' && systemScheme === 'dark');
  return isDark ? darkThemeColors : lightThemeColors;
}
