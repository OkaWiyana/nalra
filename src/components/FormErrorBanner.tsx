import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import { radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface FormErrorBannerProps {
  message: string | null;
}

export function FormErrorBanner({ message }: FormErrorBannerProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  if (!message) {
    return null;
  }

  return (
    <View style={styles.banner} accessibilityRole="alert">
      <AlertCircle
        size={16}
        color={theme.semantic.expense}
        strokeWidth={2.2}
        style={styles.icon}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: theme.semantic.expenseBg,
      borderWidth: 1,
      borderColor: theme.semantic.expenseBorder,
      borderRadius: radius.input,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      marginBottom: spacing.sm,
    },
    icon: {
      flexShrink: 0,
    },
    text: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      fontWeight: '600',
      color: theme.semantic.expense,
      flex: 1,
      lineHeight: 17,
    },
  });
