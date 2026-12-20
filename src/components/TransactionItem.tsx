import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowRight, Image as ImageIcon } from 'lucide-react-native';
import { radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { TransactionWithDetails } from '../types/finance';
import { formatIDR } from '../utils/currency';
import { formatTime } from '../utils/date';
import { parseReceiptUris } from '../utils/receipt';
import { CategoryIcon } from './CategoryIcon';

interface TransactionItemProps {
  transaction: TransactionWithDetails;
  onPress: (transaction: TransactionWithDetails) => void;
  isLast?: boolean;
}

function getAmountColor(
  type: TransactionWithDetails['type'],
  theme: ThemeColors,
): string {
  switch (type) {
    case 'income':
      return theme.semantic.income;
    case 'expense':
      return theme.semantic.expense;
    case 'transfer':
      return theme.semantic.transfer;
  }
}

function getBadgeBackground(
  type: TransactionWithDetails['type'],
  theme: ThemeColors,
): string {
  switch (type) {
    case 'income':
      return theme.semantic.incomeBg;
    case 'expense':
      return theme.semantic.expenseBg;
    case 'transfer':
      return theme.semantic.transferBg;
  }
}

export function TransactionItem({
  transaction,
  onPress,
  isLast = false,
}: TransactionItemProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const useSubCategories = true;
  const receiptCount = parseReceiptUris(transaction.receipt_uri).length;
  const amountColor = getAmountColor(transaction.type, theme);
  const badgeBackground = getBadgeBackground(transaction.type, theme);

  const categoryLabel =
    transaction.type === 'transfer'
      ? 'Transfer'
      : transaction.parent_category_name && transaction.category_name
        ? transaction.parent_sub_enabled === 1
          ? `${transaction.parent_category_name} › ${transaction.category_name}`
          : transaction.parent_category_name
        : transaction.category_name || 'Tanpa Kategori';

  const primaryTitle =
    transaction.title ||
    (transaction.type === 'transfer'
      ? 'Pindah Saldo'
      : transaction.category_name || 'Tanpa Judul');

  const subtitle =
    transaction.type === 'transfer'
      ? null
      : `${categoryLabel} • ${transaction.account_name}`;

  const iconName =
    transaction.type === 'transfer'
      ? 'ArrowLeftRight'
      : transaction.category_icon;

  return (
    <Pressable
      onPress={() => onPress(transaction)}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: badgeBackground }]}>
        <CategoryIcon name={iconName} size={18} color={amountColor} />
      </View>

      <View style={styles.content}>
        <View style={styles.titleLine}>
          <Text style={styles.title} numberOfLines={1}>
            {primaryTitle}
          </Text>
          {transaction.mindful_tag ? (
            <View style={styles.tagPill}>
              <Text style={styles.tagText}>
                {transaction.mindful_tag === 'need' ? 'Kebutuhan' : 'Keinginan'}
              </Text>
            </View>
          ) : null}
          {receiptCount > 0 ? (
            <View style={styles.receiptBadge}>
              <ImageIcon size={12} color={theme.text.secondary} strokeWidth={2} />
              {receiptCount > 1 ? (
                <Text style={styles.receiptCountText}>{receiptCount}</Text>
              ) : null}
            </View>
          ) : null}
        </View>
        {transaction.type === 'transfer' ? (
          <View style={styles.transferSubtitleRow}>
            <Text style={styles.transferAccountText} numberOfLines={1}>
              {transaction.account_name}
            </Text>
            <ArrowRight
              size={12}
              color={theme.text.secondary}
              strokeWidth={2.2}
            />
            <Text style={styles.transferAccountText} numberOfLines={1}>
              {transaction.to_account_name ?? '-'}
            </Text>
          </View>
        ) : (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>

      <View style={styles.rightColumn}>
        <Text style={[styles.amount, { color: amountColor }]} numberOfLines={1}>
          {formatIDR(transaction.amount, { type: transaction.type })}
        </Text>
        <Text style={styles.timeText}>{formatTime(transaction.timestamp)}</Text>
      </View>
    </Pressable>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      backgroundColor: theme.surface.card,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    rowPressed: {
      backgroundColor: theme.surface.subtle,
    },
    iconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    content: {
      flex: 1,
      marginRight: spacing.sm,
    },
    titleLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    title: {
      ...typography.bodyTitle,
      color: theme.text.primary,
      flexShrink: 1,
    },
    tagPill: {
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.pill,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    tagText: {
      fontSize: 10,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    receiptBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    receiptCountText: {
      fontSize: 10,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    subtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 2,
    },
    transferSubtitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginTop: 2,
    },
    transferAccountText: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      flexShrink: 1,
    },
    rightColumn: {
      alignItems: 'flex-end',
    },
    amount: {
      ...typography.amountRow,
    },
    timeText: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
  });
