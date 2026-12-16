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
    background: '#0B0D0C',
    card: '#181B1A',
    subtle: '#222625',
    textPrimary: '#F2EFE9',
    textSecondary: '#949E99',
  },
} as const;

export type ThemeColors = {
  isDark: boolean;
  brand: {
    primary: string;
    primaryDark: string;
    accent: string;
    tint: string;
    softBg: string;
    softBorder: string;
    accentSoftBg: string;
    accentSoftBorder: string;
  };
  surface: {
    header: string;
    headerTrack: string;
    headerPillActive: string;
    headerPillText: string;
    headerButton: string;
    background: string;
    card: string;
    subtle: string;
  };
  text: {
    primary: string;
    secondary: string;
    onPrimary: string;
  };
  semantic: {
    income: string;
    incomeBg: string;
    expense: string;
    expenseBg: string;
    expenseBorder: string;
    transfer: string;
    transferBg: string;
  };
  border: {
    default: string;
  };
};

export const lightThemeColors: ThemeColors = {
  isDark: false,
  brand: {
    ...colors.brand,
    tint: colors.brand.primary,
    softBg: '#EDF2EF',
    softBorder: '#D4E2DA',
    accentSoftBg: '#FFF7ED',
    accentSoftBorder: '#F3D8B6',
  },
  surface: {
    header: colors.brand.primary,
    headerTrack: 'rgba(248, 245, 238, 0.14)',
    headerPillActive: colors.surface.card,
    headerPillText: colors.brand.primary,
    headerButton: 'rgba(248, 245, 238, 0.14)',
    ...colors.surface,
  },
  text: colors.text,
  semantic: {
    income: colors.semantic.income,
    incomeBg: '#E8F3EE',
    expense: colors.semantic.expense,
    expenseBg: '#F9ECEA',
    expenseBorder: '#E9C5C1',
    transfer: colors.semantic.transfer,
    transferBg: '#EBF0F7',
  },
  border: colors.border,
};

export const darkThemeColors: ThemeColors = {
  isDark: true,
  brand: {
    primary: '#32725A',
    primaryDark: '#265946',
    accent: '#DE9A52',
    tint: '#6EC4A3',
    softBg: '#1A2823',
    softBorder: '#2B443B',
    accentSoftBg: '#231D16',
    accentSoftBorder: '#473624',
  },
  surface: {
    header: '#101915',
    headerTrack: 'rgba(0, 0, 0, 0.34)',
    headerPillActive: '#32725A',
    headerPillText: '#FFFFFF',
    headerButton: 'rgba(255, 255, 255, 0.08)',
    background: colors.dark.background,
    card: colors.dark.card,
    subtle: colors.dark.subtle,
  },
  text: {
    primary: colors.dark.textPrimary,
    secondary: colors.dark.textSecondary,
    onPrimary: '#FFFFFF',
  },
  semantic: {
    income: '#52C490',
    incomeBg: '#162921',
    expense: '#E8786C',
    expenseBg: '#2A1B1A',
    expenseBorder: '#52302D',
    transfer: '#73A1E0',
    transferBg: '#192330',
  },
  border: {
    default: '#2B302E',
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
