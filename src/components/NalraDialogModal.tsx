import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  Trash2,
} from 'lucide-react-native';
import {
  useDialogStore,
  type DialogButton,
  type DialogTone,
  type NalraDialogConfig,
} from '../store/useDialogStore';
import {
  layout,
  radius,
  spacing,
  typography,
  type ThemeColors,
} from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface NalraDialogCardProps {
  config: NalraDialogConfig;
  onDismiss: () => void;
}

function getToneAccent(tone: DialogTone, theme: ThemeColors) {
  switch (tone) {
    case 'danger':
      return { color: theme.semantic.expense, Icon: Trash2 };
    case 'warning':
      return { color: theme.brand.accent, Icon: AlertTriangle };
    case 'success':
      return { color: theme.semantic.income, Icon: CheckCircle2 };
    default:
      return null;
  }
}

export function NalraDialogCard({ config, onDismiss }: NalraDialogCardProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const tone = config.tone ?? 'info';
  const accent = getToneAccent(tone, theme);

  const buttons: DialogButton[] =
    config.buttons && config.buttons.length > 0
      ? config.buttons
      : [{ text: 'Mengerti', style: 'default' }];

  const handlePressButton = (btn: DialogButton) => {
    onDismiss();
    btn.onPress?.();
  };

  const cancelBtn = buttons.find((b) => b.style === 'cancel');

  return (
    <View style={styles.backdrop}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (cancelBtn) {
            handlePressButton(cancelBtn);
          } else if (buttons.length === 1) {
            handlePressButton(buttons[0]!);
          }
        }}
      />
      <View style={styles.card}>
        <View style={styles.titleRow}>
          {accent ? (
            <accent.Icon
              size={19}
              color={accent.color}
              strokeWidth={layout.iconStrokeWidth}
            />
          ) : null}
          <Text style={styles.title}>{config.title}</Text>
        </View>

        {config.message ? (
          <Text style={styles.message}>{config.message}</Text>
        ) : null}

        <View
          style={[
            styles.buttonRow,
            buttons.length > 2 && styles.buttonColumn,
          ]}
        >
          {buttons.map((btn, index) => {
            const isCancel = btn.style === 'cancel';
            const isDestructive = btn.style === 'destructive';
            return (
              <Pressable
                key={`${btn.text}-${index}`}
                onPress={() => handlePressButton(btn)}
                style={({ pressed }) => [
                  styles.button,
                  buttons.length <= 2 && styles.buttonFlex,
                  isCancel
                    ? styles.cancelBtn
                    : isDestructive
                      ? styles.destructiveBtn
                      : styles.primaryBtn,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.buttonText,
                    isCancel
                      ? styles.cancelBtnText
                      : isDestructive
                        ? styles.destructiveBtnText
                        : styles.primaryBtnText,
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {btn.text}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/**
 * Host global dialog untuk layar biasa (dirender di App.tsx).
 */
export function NalraDialogModal() {
  const current = useDialogStore((s) => s.current);
  const hideDialog = useDialogStore((s) => s.hideDialog);

  if (!current) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={hideDialog}
    >
      <NalraDialogCard config={current} onDismiss={hideDialog} />
    </Modal>
  );
}

/**
 * Overlay dialog inline untuk dirender di dalam komponen `<Modal>` lain
 * agar tidak tertumpuk di belakang native Modal pada Android/iOS.
 */
export function NalraInlineDialog({
  config,
  onDismiss,
}: {
  config: NalraDialogConfig | null;
  onDismiss: () => void;
}) {
  if (!config) {
    return null;
  }

  return (
    <View style={overlayStyles.container} pointerEvents="box-none">
      <NalraDialogCard config={config} onDismiss={onDismiss} />
    </View>
  );
}

const overlayStyles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    elevation: 24,
  },
});

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 340,
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    title: {
      ...typography.screenTitle,
      fontSize: 17.5,
      color: theme.text.primary,
      flex: 1,
    },
    message: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      lineHeight: 20,
      color: theme.text.secondary,
      marginBottom: spacing.xl,
    },
    buttonRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      width: '100%',
    },
    buttonColumn: {
      flexDirection: 'column',
    },
    button: {
      minHeight: 44,
      paddingVertical: spacing.md - 1,
      paddingHorizontal: spacing.md,
      borderRadius: radius.button,
      alignItems: 'center',
      justifyContent: 'center',
    },
    buttonFlex: {
      flex: 1,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    cancelBtn: {
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    primaryBtn: {
      backgroundColor: theme.brand.primary,
    },
    destructiveBtn: {
      backgroundColor: theme.semantic.expense,
    },
    buttonText: {
      ...typography.bodyTitle,
      fontSize: 14,
      fontWeight: '600',
    },
    cancelBtnText: {
      color: theme.text.secondary,
    },
    primaryBtnText: {
      color: theme.text.onPrimary,
    },
    destructiveBtnText: {
      color: '#FFFFFF',
    },
  });
