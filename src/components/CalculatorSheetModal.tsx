import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Delete, X } from 'lucide-react-native';
import { BottomSheetModal } from './BottomSheetModal';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import {
  amountToCalcExpression,
  appendCalcToken,
  evaluateCalcExpression,
  formatCalcDisplay,
} from '../utils/calculator';
import { formatIDR, roundCurrency } from '../utils/currency';

interface CalculatorSheetModalProps {
  visible: boolean;
  initialAmount: number;
  accentColor: string;
  onApply: (amount: number) => void;
  onClose: () => void;
}

type KeyDef = {
  label: string;
  token: string;
  kind: 'digit' | 'op' | 'action' | 'equals';
};

const KEY_ROWS: ReadonlyArray<ReadonlyArray<KeyDef>> = [
  [
    { label: 'C', token: 'CLEAR', kind: 'action' },
    { label: '⌫', token: 'BACK', kind: 'action' },
    { label: '000', token: '000', kind: 'digit' },
    { label: '÷', token: '/', kind: 'op' },
  ],
  [
    { label: '7', token: '7', kind: 'digit' },
    { label: '8', token: '8', kind: 'digit' },
    { label: '9', token: '9', kind: 'digit' },
    { label: '×', token: '*', kind: 'op' },
  ],
  [
    { label: '4', token: '4', kind: 'digit' },
    { label: '5', token: '5', kind: 'digit' },
    { label: '6', token: '6', kind: 'digit' },
    { label: '−', token: '-', kind: 'op' },
  ],
  [
    { label: '1', token: '1', kind: 'digit' },
    { label: '2', token: '2', kind: 'digit' },
    { label: '3', token: '3', kind: 'digit' },
    { label: '+', token: '+', kind: 'op' },
  ],
  [
    { label: '00', token: '00', kind: 'digit' },
    { label: '0', token: '0', kind: 'digit' },
    { label: ',', token: ',', kind: 'digit' },
    { label: '=', token: 'EQUALS', kind: 'equals' },
  ],
];

export function CalculatorSheetModal({
  visible,
  initialAmount,
  accentColor,
  onApply,
  onClose,
}: CalculatorSheetModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [expression, setExpression] = useState('');

  useEffect(() => {
    if (visible) {
      setExpression(amountToCalcExpression(initialAmount));
    }
  }, [visible, initialAmount]);

  const { value: evaluatedValue, error: evalError } = useMemo(
    () => evaluateCalcExpression(expression),
    [expression]
  );

  const hasOperator = /[+\-*/]/.test(expression.replace(/^-/, ''));
  const positiveValue =
    evaluatedValue !== null && evaluatedValue > 0
      ? roundCurrency(evaluatedValue)
      : null;

  const handlePressKey = (token: string) => {
    if (token === 'CLEAR') {
      setExpression('');
      return;
    }
    if (token === 'BACK') {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    if (token === 'EQUALS') {
      if (evaluatedValue !== null && evalError === null) {
        setExpression(
          evaluatedValue > 0 ? amountToCalcExpression(evaluatedValue) : ''
        );
      }
      return;
    }
    setExpression((prev) => appendCalcToken(prev, token));
  };

  const handleApply = () => {
    if (positiveValue === null || evalError !== null) {
      return;
    }
    onApply(positiveValue);
    onClose();
  };

  const canApply = positiveValue !== null && evalError === null;

  return (
    <BottomSheetModal visible={visible} onClose={onClose} maxHeight="90%">
      <View style={styles.container}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>Kalkulator Cepat</Text>
          <Pressable
            onPress={onClose}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Tutup kalkulator"
          >
            <X
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <View style={styles.displayBox}>
          <Text
            style={styles.expressionText}
            numberOfLines={2}
            adjustsFontSizeToFit
          >
            {formatCalcDisplay(expression)}
          </Text>
          {evalError ? (
            <Text style={styles.errorText}>{evalError}</Text>
          ) : (
            <Text
              style={[
                styles.resultText,
                {
                  color:
                    evaluatedValue !== null && evaluatedValue < 0
                      ? theme.semantic.expense
                      : hasOperator
                        ? accentColor
                        : theme.text.primary,
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {evaluatedValue !== null ? formatIDR(evaluatedValue) : 'Rp 0,00'}
            </Text>
          )}
        </View>

        <View style={styles.keypad}>
          {KEY_ROWS.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.keyRow}>
              {row.map((key) => {
                const isOp = key.kind === 'op';
                const isAction = key.kind === 'action';
                const isEquals = key.kind === 'equals';
                return (
                  <Pressable
                    key={key.token}
                    onPress={() => handlePressKey(key.token)}
                    style={({ pressed }) => [
                      styles.key,
                      isOp && styles.keyOp,
                      isAction && styles.keyAction,
                      isEquals && styles.keyEquals,
                      pressed && styles.keyPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={key.token === 'BACK' ? 'Hapus' : key.label}
                  >
                    {key.token === 'BACK' ? (
                      <Delete
                        size={20}
                        color={theme.text.primary}
                        strokeWidth={2}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.keyText,
                          isOp && styles.keyOpText,
                          isAction && styles.keyActionText,
                          isEquals && styles.keyEqualsText,
                        ]}
                      >
                        {key.label}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <Pressable
          onPress={handleApply}
          disabled={!canApply}
          style={({ pressed }) => [
            styles.applyBtn,
            !canApply && styles.applyBtnDisabled,
            pressed && canApply && styles.applyBtnPressed,
          ]}
        >
          <Text style={styles.applyBtnText} numberOfLines={1}>
            {canApply
              ? `Pakai Nominal (${formatIDR(positiveValue)})`
              : evaluatedValue !== null && evaluatedValue < 0
                ? 'Hasil harus lebih dari Rp 0,00'
                : 'Pakai Nominal'}
          </Text>
        </Pressable>
      </View>
    </BottomSheetModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    container: {
      gap: spacing.md,
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: radius.pill,
      backgroundColor: theme.border.default,
      marginTop: -spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    displayBox: {
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      minHeight: 84,
      justifyContent: 'space-between',
      alignItems: 'flex-end',
    },
    expressionText: {
      fontSize: 16,
      fontWeight: '500',
      color: theme.text.secondary,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
    },
    resultText: {
      fontSize: 26,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
    },
    errorText: {
      ...typography.bodyTitle,
      fontSize: 15,
      fontWeight: '600',
      color: theme.semantic.expense,
    },
    keypad: {
      gap: spacing.sm,
    },
    keyRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    key: {
      flex: 1,
      height: 52,
      borderRadius: radius.input,
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    keyOp: {
      backgroundColor: theme.brand.softBg,
      borderColor: theme.brand.softBorder,
    },
    keyAction: {
      backgroundColor: theme.surface.card,
    },
    keyEquals: {
      backgroundColor: theme.brand.accent,
      borderColor: theme.brand.accent,
    },
    keyPressed: {
      opacity: 0.72,
    },
    keyText: {
      fontSize: 19,
      fontWeight: '600',
      color: theme.text.primary,
      fontVariant: ['tabular-nums'],
    },
    keyOpText: {
      fontSize: 22,
      fontWeight: '700',
      color: theme.brand.tint,
    },
    keyActionText: {
      fontSize: 16,
      fontWeight: '700',
      color: theme.semantic.expense,
    },
    keyEqualsText: {
      fontSize: 22,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    applyBtn: {
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: 14,
      paddingHorizontal: spacing.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    applyBtnDisabled: {
      opacity: 0.45,
    },
    applyBtnPressed: {
      opacity: 0.85,
    },
    applyBtnText: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: theme.text.onPrimary,
      fontVariant: ['tabular-nums'],
    },
  });
