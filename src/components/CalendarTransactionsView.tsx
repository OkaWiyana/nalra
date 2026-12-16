import React, { useMemo } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { TransactionWithDetails } from '../types/finance';
import { formatCompactIDR, formatIDR, roundCurrency } from '../utils/currency';
import {
  formatFullDate,
  getCalendarGridDays,
  toDateStr,
} from '../utils/date';
import { TransactionItem } from './TransactionItem';

const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

interface CalendarTransactionsViewProps {
  monthStr: string;
  transactions: readonly TransactionWithDetails[];
  selectedDateStr: string;
  onSelectDate: (dateStr: string) => void;
  onPressTransaction: (tx: TransactionWithDetails) => void;
}

export function CalendarTransactionsView({
  monthStr,
  transactions,
  selectedDateStr,
  onSelectDate,
  onPressTransaction,
}: CalendarTransactionsViewProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const todayStr = toDateStr(new Date());
  const cells = useMemo(() => getCalendarGridDays(monthStr), [monthStr]);

  const dailyTotals = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'income' && tx.type !== 'expense') {
        continue;
      }
      const existing = map.get(tx.date_str) ?? { income: 0, expense: 0 };
      const amt = roundCurrency(tx.amount);
      if (tx.type === 'income') {
        existing.income = roundCurrency(existing.income + amt);
      } else {
        existing.expense = roundCurrency(existing.expense + amt);
      }
      map.set(tx.date_str, existing);
    }
    return map;
  }, [transactions]);

  const selectedDayTransactions = useMemo(
    () => transactions.filter((tx) => tx.date_str === selectedDateStr),
    [transactions, selectedDateStr]
  );

  const selectedTotals = dailyTotals.get(selectedDateStr) ?? {
    income: 0,
    expense: 0,
  };

  const renderCalendarHeader = () => (
    <View>
      <View style={styles.calendarCard}>
        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((label, idx) => (
            <View key={label} style={styles.cellWrapper}>
              <Text
                style={[
                  styles.weekdayText,
                  idx === 0 && { color: theme.semantic.expense },
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((cell) => {
            const totals = cell.isCurrentMonth
              ? dailyTotals.get(cell.dateStr)
              : undefined;
            const isSelected = cell.dateStr === selectedDateStr;
            const isToday = cell.dateStr === todayStr;

            return (
              <Pressable
                key={cell.dateStr}
                disabled={!cell.isCurrentMonth}
                onPress={() => onSelectDate(cell.dateStr)}
                style={[
                  styles.dayCell,
                  isSelected && styles.dayCellSelected,
                  !isSelected && isToday && styles.dayCellToday,
                  !cell.isCurrentMonth && styles.dayCellOutside,
                ]}
              >
                <Text
                  style={[
                    styles.dayNumber,
                    !cell.isCurrentMonth && styles.dayNumberOutside,
                    isSelected && styles.dayNumberSelected,
                  ]}
                >
                  {cell.day}
                </Text>

                {totals && totals.income > 0 ? (
                  <Text
                    style={[
                      styles.compactAmount,
                      {
                        color: isSelected
                          ? '#BCE3CE'
                          : theme.semantic.income,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    +{formatCompactIDR(totals.income)}
                  </Text>
                ) : null}

                {totals && totals.expense > 0 ? (
                  <Text
                    style={[
                      styles.compactAmount,
                      {
                        color: isSelected
                          ? '#F5C4BE'
                          : theme.semantic.expense,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    -{formatCompactIDR(totals.expense)}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.selectedHeader}>
        <View style={styles.selectedHeaderLeft}>
          <Text style={styles.selectedDateTitle}>
            {formatFullDate(selectedDateStr)}
          </Text>
          <Text style={styles.selectedCount}>
            {selectedDayTransactions.length} transaksi
          </Text>
        </View>
        <View style={styles.selectedTotals}>
          {selectedTotals.income > 0 ? (
            <Text style={styles.selectedIncome}>
              {formatIDR(selectedTotals.income, { type: 'income' })}
            </Text>
          ) : null}
          {selectedTotals.expense > 0 ? (
            <Text style={styles.selectedExpense}>
              {formatIDR(selectedTotals.expense, { type: 'expense' })}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <FlatList<TransactionWithDetails>
      data={selectedDayTransactions}
      keyExtractor={(item) => String(item.id)}
      ListHeaderComponent={renderCalendarHeader}
      initialNumToRender={12}
      maxToRenderPerBatch={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      contentContainerStyle={styles.listContent}
      renderItem={({ item, index }) => {
        const isFirst = index === 0;
        const isLast = index === selectedDayTransactions.length - 1;
        return (
          <View
            style={[
              styles.itemWrapper,
              isFirst && styles.itemFirst,
              isLast && styles.itemLast,
            ]}
          >
            <TransactionItem
              transaction={item}
              onPress={onPressTransaction}
              isLast={isLast}
            />
          </View>
        );
      }}
      ListEmptyComponent={
        <View style={styles.emptyDayCard}>
          <CalendarDays
            size={22}
            color={theme.text.secondary}
            strokeWidth={layout.iconStrokeWidth}
          />
          <Text style={styles.emptyDayText}>
            Tidak ada catatan pada tanggal ini.
          </Text>
        </View>
      }
    />
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 96,
    },
    calendarCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.sm,
      marginBottom: spacing.md,
    },
    weekdayRow: {
      flexDirection: 'row',
      marginBottom: spacing.xs,
      paddingVertical: spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    cellWrapper: {
      width: '14.2857%',
      alignItems: 'center',
    },
    weekdayText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCell: {
      width: '14.2857%',
      minHeight: 52,
      borderRadius: 10,
      paddingVertical: 4,
      paddingHorizontal: 2,
      alignItems: 'center',
    },
    dayCellSelected: {
      backgroundColor: theme.brand.primary,
    },
    dayCellToday: {
      borderWidth: 1.5,
      borderColor: theme.brand.accent,
    },
    dayCellOutside: {
      opacity: 0.3,
    },
    dayNumber: {
      ...typography.bodyCaption,
      fontSize: 12,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.text.primary,
      marginBottom: 2,
    },
    dayNumberOutside: {
      color: theme.text.secondary,
    },
    dayNumberSelected: {
      color: theme.text.onPrimary,
      fontWeight: '700',
    },
    compactAmount: {
      fontSize: 9,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      lineHeight: 11,
    },
    selectedHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
      paddingHorizontal: 2,
    },
    selectedHeaderLeft: {
      flex: 1,
      marginRight: spacing.sm,
    },
    selectedDateTitle: {
      ...typography.sectionHeader,
      color: theme.text.primary,
    },
    selectedCount: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 1,
    },
    selectedTotals: {
      alignItems: 'flex-end',
    },
    selectedIncome: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.income,
    },
    selectedExpense: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.expense,
    },
    itemWrapper: {
      overflow: 'hidden',
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.border.default,
    },
    itemFirst: {
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      borderTopWidth: 1,
    },
    itemLast: {
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      borderBottomWidth: 1,
    },
    emptyDayCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    emptyDayText: {
      ...typography.bodyCaption,
      fontSize: 13,
      color: theme.text.secondary,
    },
  });
