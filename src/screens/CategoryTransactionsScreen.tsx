import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ArrowLeft } from 'lucide-react-native';
import { CategoryIcon } from '../components/CategoryIcon';
import { TransactionItem } from '../components/TransactionItem';
import {
  getTransactionsByCategoryAndDateRange,
  groupTransactionsByDate,
} from '../database/queries';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { TransactionWithDetails } from '../types/finance';
import { formatIDR, roundCurrency } from '../utils/currency';
import { formatDateSectionHeader } from '../utils/date';

type ScreenRouteProp = RouteProp<RootStackParamList, 'CategoryTransactions'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface TransactionSection {
  dateStr: string;
  dayIncome: number;
  dayExpense: number;
  data: TransactionWithDetails[];
}

export function CategoryTransactionsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<ScreenRouteProp>();

  const {
    categoryId,
    categoryName,
    categoryIcon,
    type,
    startDateStr,
    endDateStr,
    periodLabel,
    accountId = null,
    accountName = null,
    searchQuery = '',
    percentage,
  } = route.params;

  const storeTransactions = useFinanceStore((s) => s.transactions);
  const [items, setItems] = useState<TransactionWithDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);

    void getTransactionsByCategoryAndDateRange(
      startDateStr,
      endDateStr,
      type,
      categoryId,
      accountId,
      searchQuery
    )
      .then((rows) => {
        if (active) {
          setItems(rows);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    startDateStr,
    endDateStr,
    type,
    categoryId,
    accountId,
    searchQuery,
    storeTransactions,
  ]);

  const sections: TransactionSection[] = useMemo(() => {
    const groups = groupTransactionsByDate(items);
    return groups.map((g) => ({
      dateStr: g.dateStr,
      dayIncome: g.dayIncome,
      dayExpense: g.dayExpense,
      data: g.items,
    }));
  }, [items]);

  const liveTotal = useMemo(
    () => roundCurrency(items.reduce((sum, tx) => sum + tx.amount, 0)),
    [items]
  );

  const renderSectionHeader = ({
    section,
  }: {
    section: SectionListData<TransactionWithDetails, TransactionSection>;
  }) => {
    const dateInfo = formatDateSectionHeader(section.dateStr);
    const subtotal =
      type === 'income' ? section.dayIncome : section.dayExpense;

    return (
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderLeft}>
          <Text style={styles.dayNumber}>{dateInfo.dayNumber}</Text>
          <View>
            <Text style={styles.weekdayText}>{dateInfo.weekdayName}</Text>
            <Text style={styles.monthYearSub}>{dateInfo.monthYearLabel}</Text>
          </View>
        </View>
        <Text
          style={[
            styles.subtotalText,
            {
              color:
                type === 'income'
                  ? theme.semantic.income
                  : theme.semantic.expense,
            },
          ]}
        >
          {formatIDR(subtotal, { type })}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
          >
            <ArrowLeft
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
          <Text style={styles.monthText} numberOfLines={1}>
            {periodLabel}
            {accountName ? ` • ${accountName}` : ''}
            {searchQuery.trim() ? ` • "${searchQuery.trim()}"` : ''}
          </Text>
          <View style={styles.backPlaceholder} />
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.categoryBadge}>
            <CategoryIcon
              name={categoryIcon}
              size={22}
              color={theme.brand.tint}
            />
          </View>
          <View style={styles.summaryInfo}>
            <Text style={styles.categoryTitle} numberOfLines={1}>
              {categoryName}
            </Text>
            <Text style={styles.txCountText}>
              {items.length} transaksi •{' '}
              {percentage.toFixed(1).replace('.', ',')}% dari{' '}
              {type === 'income' ? 'pemasukan' : 'pengeluaran'}
            </Text>
          </View>
          <Text
            style={[
              styles.totalAmount,
              {
                color:
                  type === 'income'
                    ? theme.semantic.income
                    : theme.semantic.expense,
              },
            ]}
          >
            {formatIDR(liveTotal)}
          </Text>
        </View>
      </View>

      <View style={styles.listContainer}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.brand.tint} />
          </View>
        ) : (
          <SectionList<TransactionWithDetails, TransactionSection>
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            stickySectionHeadersEnabled={false}
            initialNumToRender={15}
            maxToRenderPerBatch={15}
            windowSize={7}
            removeClippedSubviews={Platform.OS === 'android'}
            contentContainerStyle={[
              styles.listContent,
              sections.length === 0 && styles.emptyListContent,
            ]}
            renderSectionHeader={renderSectionHeader}
            renderItem={({ item, index, section }) => {
              const isFirst = index === 0;
              const isLast = index === section.data.length - 1;
              return (
                <View
                  style={[
                    styles.itemCardWrapper,
                    isFirst && styles.itemCardFirst,
                    isLast && styles.itemCardLast,
                  ]}
                >
                  <TransactionItem
                    transaction={item}
                    onPress={(tx) =>
                      navigation.navigate('TransactionForm', {
                        transaction: tx,
                      })
                    }
                    isLast={isLast}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Tidak ada transaksi</Text>
                <Text style={styles.emptySubtitle}>
                  Semua transaksi pada kategori ini telah dihapus atau dipindahkan.
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.surface.header,
    },
    header: {
      backgroundColor: theme.surface.header,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.lg,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    backButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backPlaceholder: {
      width: 36,
      height: 36,
    },
    monthText: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.onPrimary,
      flex: 1,
      textAlign: 'center',
      marginHorizontal: spacing.sm,
    },
    summaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    categoryBadge: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    summaryInfo: {
      flex: 1,
      marginRight: spacing.sm,
    },
    categoryTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
    },
    txCountText: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 2,
    },
    totalAmount: {
      ...typography.amountRow,
      fontSize: 15,
    },
    listContainer: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    loadingBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing['2xl'],
    },
    emptyListContent: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: spacing.md,
      paddingBottom: spacing.sm,
    },
    sectionHeaderLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    dayNumber: {
      fontSize: 20,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.text.primary,
      minWidth: 26,
    },
    weekdayText: {
      ...typography.sectionHeader,
      color: theme.text.primary,
    },
    monthYearSub: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
    },
    subtotalText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    itemCardWrapper: {
      overflow: 'hidden',
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.border.default,
    },
    itemCardFirst: {
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      borderTopWidth: 1,
    },
    itemCardLast: {
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      borderBottomWidth: 1,
      marginBottom: spacing.xs,
    },
    emptyCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
      alignItems: 'center',
    },
    emptyTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
      marginBottom: spacing.xs,
    },
    emptySubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      textAlign: 'center',
    },
  });
