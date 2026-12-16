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
  Info,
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

function getToneVisual(tone: DialogTone, theme: ThemeColors) {
  switch (tone) {
    case 'danger':
      return {
        bg: theme.semantic.expenseBg,
        color: theme.semantic.expense,
        Icon: Trash2,
      };
    case 'warning':
      return {
        bg: theme.brand.accentSoftBg,
        color: theme.brand.accent,
        Icon: AlertTriangle,
      };
    case 'success':
      return {
        bg: theme.semantic.incomeBg,
        color: theme.semantic.income,
        Icon: CheckCircle2,
      };
    default:
      return {
        bg: theme.brand.softBg,
        color: theme.brand.tint,
        Icon: Info,
      };
  }
}

export function NalraDialogCard({ config, onDismiss }: NalraDialogCardProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const tone = config.tone ?? 'info';
  const visual = getToneVisual(tone, theme);
  const IconComponent = visual.Icon;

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
        <View style={[styles.iconBadge, { backgroundColor: visual.bg }]}>
          <IconComponent
            size={24}
            color={visual.color}
            strokeWidth={layout.iconStrokeWidth}
          />
        </View>

        <Text style={styles.title}>{config.title}</Text>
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
      borderRadius: radius.card + 4,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
      alignItems: 'center',
    },
    iconBadge: {
      width: 52,
      height: 52,
      borderRadius: 26,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    title: {
      ...typography.screenTitle,
      fontSize: 18,
      color: theme.text.primary,
      textAlign: 'center',
      marginBottom: spacing.xs + 2,
    },
    message: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      lineHeight: 20,
      color: theme.text.secondary,
      textAlign: 'center',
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
      paddingVertical: spacing.md,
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
