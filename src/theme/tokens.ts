import type { TextStyle } from 'react-native';

export const colors = {
  brand: {
    primary: '#2B463C',
    primaryDark: '#1E322B',
    accent: '#D69148',
  },
  surface: {
    background: '#F8F5EE',
    card: '#FFFFFF',
    subtle: '#EFECE4',
  },
  text: {
    primary: '#1C2622',
    secondary: '#5C6B64',
    onPrimary: '#F8F5EE',
  },
  semantic: {
    income: '#2E7D5B',
    expense: '#C0564B',
    transfer: '#4A6FA5',
  },
  border: {
    default: '#E2DDD2',
  },
  dark: {
    background: '#141C19',
    card: '#1D2824',
    subtle: '#263530',
    textPrimary: '#F4F1EA',
    textSecondary: '#9BA8A2',
  },
} as const;

export type ThemeColors = {
  brand: {
    primary: string;
    primaryDark: string;
    accent: string;
  };
  surface: {
    background: string;
    card: string;
    subtle: string;
  };
  text: {
    primary: string;
    secondary: string;
    onPrimary: string;
  };
  semantic: typeof colors.semantic;
  border: {
    default: string;
  };
};

export const lightThemeColors: ThemeColors = {
  brand: colors.brand,
  surface: colors.surface,
  text: colors.text,
  semantic: colors.semantic,
  border: colors.border,
};

export const darkThemeColors: ThemeColors = {
  brand: colors.brand,
  surface: {
    background: colors.dark.background,
    card: colors.dark.card,
    subtle: colors.dark.subtle,
  },
  text: {
    primary: colors.dark.textPrimary,
    secondary: colors.dark.textSecondary,
    onPrimary: colors.text.onPrimary,
  },
  semantic: colors.semantic,
  border: {
    default: colors.dark.subtle,
  },
};

export const fontFamily = {
  sans: 'Plus Jakarta Sans',
  fallback: 'Inter',
} as const;

export const tabularNumsStyle: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
};

export const typography = {
  displayAmount: {
    fontFamily: fontFamily.sans,
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
  },
  screenTitle: {
    fontFamily: fontFamily.sans,
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
  },
  sectionHeader: {
    fontFamily: fontFamily.sans,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  bodyTitle: {
    fontFamily: fontFamily.sans,
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 20,
  },
  bodyCaption: {
    fontFamily: fontFamily.sans,
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 16,
  },
  amountRow: {
    fontFamily: fontFamily.sans,
    fontSize: 15,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
} as const satisfies Record<string, TextStyle>;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
} as const;

export const radius = {
  card: 16,
  input: 12,
  button: 12,
  pill: 9999,
  fab: 28,
} as const;

export const layout = {
  tabBarHeight: 64,
  fabSize: 56,
  iconStrokeWidth: 2,
} as const;

export const tokens = {
  colors,
  fontFamily,
  typography,
  spacing,
  radius,
  layout,
} as const;
