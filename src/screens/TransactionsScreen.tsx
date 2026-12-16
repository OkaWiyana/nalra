import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
  type SectionListData,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';
import { CalendarTransactionsView } from '../components/CalendarTransactionsView';
import { FloatingActionButton } from '../components/FloatingActionButton';
import { NalraLogo } from '../components/NalraLogo';
import {
  DEFAULT_TRANSACTION_FILTER,
  TransactionFilterModal,
  type TransactionFilterState,
} from '../components/TransactionFilterModal';
import { TransactionItem } from '../components/TransactionItem';
import { YearlySummaryView } from '../components/YearlySummaryView';
import { groupTransactionsByDate } from '../database/queries';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { TransactionWithDetails } from '../types/finance';
import { formatIDR, roundCurrency } from '../utils/currency';
import { formatDateSectionHeader, formatMonthYear, toDateStr } from '../utils/date';

type ViewMode = 'daily' | 'calendar' | 'yearly';

interface TransactionSection {
  dateStr: string;
  dayIncome: number;
  dayExpense: number;
  data: TransactionWithDetails[];
}

const VIEW_TABS: ReadonlyArray<{ value: ViewMode; label: string }> = [
  { value: 'daily', label: 'Harian' },
  { value: 'calendar', label: 'Kalender' },
  { value: 'yearly', label: 'Tahunan' },
];

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

export function TransactionsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();

  const selectedMonth = useFinanceStore((s) => s.selectedMonth);
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const transactions = useFinanceStore((s) => s.transactions);
  const monthlySummary = useFinanceStore((s) => s.monthlySummary);
  const setSelectedMonth = useFinanceStore((s) => s.setSelectedMonth);
  const stepSelectedMonth = useFinanceStore((s) => s.stepSelectedMonth);

  const [viewMode, setViewMode] = useState<ViewMode>('daily');
  const [selectedYear, setSelectedYear] = useState<number>(() =>
    Number.parseInt(selectedMonth.slice(0, 4), 10) || new Date().getFullYear()
  );
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => {
    const todayStr = toDateStr(new Date());
    return todayStr.startsWith(selectedMonth) ? todayStr : `${selectedMonth}-01`;
  });
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filter, setFilter] = useState<TransactionFilterState>(
    DEFAULT_TRANSACTION_FILTER
  );

  const hasActiveFilter =
    filter.type !== 'all' ||
    filter.accountId !== null ||
    filter.categoryId !== null;
  const trimmedSearch = searchQuery.trim();
  const isSearchOrFilterActive = hasActiveFilter || trimmedSearch.length > 0;

  // Keep calendar selected date within current month & year synced
  useEffect(() => {
    const todayStr = toDateStr(new Date());
    if (!selectedCalendarDate.startsWith(selectedMonth)) {
      setSelectedCalendarDate(
        todayStr.startsWith(selectedMonth) ? todayStr : `${selectedMonth}-01`
      );
    }
    const parsedYear = Number.parseInt(selectedMonth.slice(0, 4), 10);
    if (Number.isFinite(parsedYear)) {
      setSelectedYear(parsedYear);
    }
  }, [selectedMonth, selectedCalendarDate]);

  const matchingFilterCategoryIds = useMemo(() => {
    if (filter.categoryId === null) {
      return null;
    }
    const ids = new Set<number>([filter.categoryId]);
    for (const c of categories) {
      if (c.parent_id === filter.categoryId) {
        ids.add(c.id);
      }
    }
    return ids;
  }, [filter.categoryId, categories]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((tx) => {
      if (filter.type !== 'all' && tx.type !== filter.type) {
        return false;
      }
      if (
        filter.accountId !== null &&
        tx.account_id !== filter.accountId &&
        tx.to_account_id !== filter.accountId
      ) {
        return false;
      }
      if (
        matchingFilterCategoryIds !== null &&
        (tx.category_id === null || !matchingFilterCategoryIds.has(tx.category_id))
      ) {
        return false;
      }
      if (!q) {
        return true;
      }
      const haystacks = [
        tx.title,
        tx.note,
        tx.category_name,
        tx.parent_category_name,
        tx.account_name,
        tx.to_account_name,
      ];
      return haystacks.some(
        (val) => typeof val === 'string' && val.toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, filter]);

  const activeFilterLabels = useMemo(() => {
    const parts: string[] = [];
    if (filter.type === 'expense') parts.push('Pengeluaran');
    else if (filter.type === 'income') parts.push('Pemasukan');
    else if (filter.type === 'transfer') parts.push('Pindah Saldo');

    if (filter.accountId !== null) {
      const acc = accounts.find((a) => a.id === filter.accountId);
      if (acc) parts.push(acc.name);
    }
    if (filter.categoryId !== null) {
      const cat = categories.find((c) => c.id === filter.categoryId);
      if (cat) parts.push(cat.name);
    }
    if (trimmedSearch) {
      parts.push(`"${trimmedSearch}"`);
    }
    return parts;
  }, [filter, accounts, categories, trimmedSearch]);

  const filteredSummary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    for (const tx of filteredTransactions) {
      const amt = roundCurrency(tx.amount);
      if (tx.type === 'income') {
        totalIncome = roundCurrency(totalIncome + amt);
      } else if (tx.type === 'expense') {
        totalExpense = roundCurrency(totalExpense + amt);
      }
    }
    return {
      totalIncome,
      totalExpense,
      netCashflow: roundCurrency(totalIncome - totalExpense),
    };
  }, [filteredTransactions]);

  const sections: TransactionSection[] = useMemo(() => {
    const groups = groupTransactionsByDate(filteredTransactions);
    return groups.map((group) => ({
      dateStr: group.dateStr,
      dayIncome: group.dayIncome,
      dayExpense: group.dayExpense,
      data: group.items,
    }));
  }, [filteredTransactions]);

  const toggleSearch = () => {
    if (isSearchOpen) {
      setIsSearchOpen(false);
      setSearchQuery('');
    } else {
      setIsSearchOpen(true);
    }
  };

  const handleSelectViewMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'yearly' && isSearchOpen) {
      setIsSearchOpen(false);
      setSearchQuery('');
    }
  };

  const handleOpenAdd = () => {
    const todayStr = toDateStr(new Date());
    const defaultDateStr =
      viewMode === 'calendar'
        ? selectedCalendarDate
        : todayStr.startsWith(selectedMonth)
          ? todayStr
          : `${selectedMonth}-01`;

    navigation.navigate('TransactionForm', {
      initialType: 'expense',
      initialDateStr: defaultDateStr,
    });
  };

  const handlePressTransaction = (tx: TransactionWithDetails) => {
    navigation.navigate('TransactionForm', {
      transaction: tx,
    });
  };

  const handleOpenMonthFromYearly = (monthStr: string) => {
    void setSelectedMonth(monthStr);
    setViewMode('daily');
  };

  const netColor =
    monthlySummary.netCashflow > 0
      ? theme.semantic.income
      : monthlySummary.netCashflow < 0
        ? theme.semantic.expense
        : theme.text.primary;

  const renderSectionHeader = ({
    section,
  }: {
    section: SectionListData<TransactionWithDetails, TransactionSection>;
  }) => {
    const dateInfo = formatDateSectionHeader(section.dateStr);

    return (
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeaderLeft}>
          <Text style={styles.dayNumber}>{dateInfo.dayNumber}</Text>
          <View>
            <View style={styles.weekdayRow}>
              <Text style={styles.weekdayText}>{dateInfo.weekdayName}</Text>
              {dateInfo.isToday ? (
                <View style={styles.todayBadge}>
                  <Text style={styles.todayBadgeText}>Hari ini</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.monthYearSub}>{dateInfo.monthYearLabel}</Text>
          </View>
        </View>

        <View style={styles.sectionSubtotals}>
          {section.dayIncome > 0 ? (
            <Text style={styles.dayIncomeText}>
              {formatIDR(section.dayIncome, { type: 'income' })}
            </Text>
          ) : null}
          {section.dayExpense > 0 ? (
            <Text style={styles.dayExpenseText}>
              {formatIDR(section.dayExpense, { type: 'expense' })}
            </Text>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <NalraLogo size={26} withBackground={false} />
            <Text style={styles.brandTitle}>Nalra</Text>
          </View>

          {viewMode !== 'yearly' ? (
            <View style={styles.headerActions}>
              <Pressable
                onPress={() => setIsFilterOpen(true)}
                style={({ pressed }) => [
                  styles.searchToggleBtn,
                  hasActiveFilter && styles.searchToggleBtnActive,
                  pressed && styles.monthButtonPressed,
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Filter catatan"
              >
                <SlidersHorizontal
                  size={17}
                  color={hasActiveFilter ? '#FFFFFF' : theme.text.onPrimary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>

              <Pressable
                onPress={toggleSearch}
                style={({ pressed }) => [
                  styles.searchToggleBtn,
                  isSearchOpen && styles.searchToggleBtnActive,
                  pressed && styles.monthButtonPressed,
                ]}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={isSearchOpen ? 'Tutup pencarian' : 'Cari transaksi'}
              >
                {isSearchOpen ? (
                  <X size={18} color="#FFFFFF" strokeWidth={layout.iconStrokeWidth} />
                ) : (
                  <Search
                    size={18}
                    color={theme.text.onPrimary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        {isSearchOpen && viewMode !== 'yearly' ? (
          <View style={styles.searchBar}>
            <Search
              size={16}
              color="rgba(248, 245, 238, 0.7)"
              strokeWidth={layout.iconStrokeWidth}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari judul, kategori, aset, atau catatan..."
              placeholderTextColor="rgba(248, 245, 238, 0.65)"
              style={styles.searchInput}
              autoFocus
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <X
                  size={16}
                  color="rgba(248, 245, 238, 0.8)"
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Switcher Periode (< Bulan Tahun > atau < Tahun >) */}
        <View style={styles.monthSwitcher}>
          <Pressable
            onPress={() => {
              if (viewMode === 'yearly') {
                setSelectedYear((y) => y - 1);
              } else {
                void stepSelectedMonth(-1);
              }
            }}
            style={({ pressed }) => [
              styles.monthButton,
              pressed && styles.monthButtonPressed,
            ]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'yearly' ? 'Tahun sebelumnya' : 'Bulan sebelumnya'
            }
          >
            <ChevronLeft
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Text style={styles.monthLabel}>
            {viewMode === 'yearly'
              ? `Tahun ${selectedYear}`
              : formatMonthYear(selectedMonth)}
          </Text>

          <Pressable
            onPress={() => {
              if (viewMode === 'yearly') {
                setSelectedYear((y) => y + 1);
              } else {
                void stepSelectedMonth(1);
              }
            }}
            style={({ pressed }) => [
              styles.monthButton,
              pressed && styles.monthButtonPressed,
            ]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              viewMode === 'yearly' ? 'Tahun berikutnya' : 'Bulan berikutnya'
            }
          >
            <ChevronRight
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        {/* Tab Tampilan: Harian | Kalender | Tahunan */}
        <View style={styles.viewTabs}>
          {VIEW_TABS.map((tab) => {
            const active = viewMode === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => handleSelectViewMode(tab.value)}
                style={[styles.viewTabItem, active && styles.viewTabItemActive]}
              >
                <Text
                  style={[
                    styles.viewTabText,
                    active && styles.viewTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Ringkasan Bulanan untuk Harian & Kalender */}
        {viewMode !== 'yearly' ? (
          <View style={styles.summaryCard}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Uang Masuk</Text>
              <Text
                style={[styles.summaryValue, { color: theme.semantic.income }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatIDR(monthlySummary.totalIncome)}
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Uang Keluar</Text>
              <Text
                style={[styles.summaryValue, { color: theme.semantic.expense }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatIDR(monthlySummary.totalExpense)}
              </Text>
            </View>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryCol}>
              <Text style={styles.summaryLabel}>Selisih</Text>
              <Text
                style={[styles.summaryValue, { color: netColor }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatIDR(monthlySummary.netCashflow, { showSign: true })}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={styles.listContainer}>
        {isSearchOrFilterActive && viewMode !== 'yearly' ? (
          <View style={styles.activeFilterBar}>
            <View style={styles.activeFilterInfo}>
              <Text style={styles.activeFilterText} numberOfLines={1}>
                {activeFilterLabels.join(' • ')} ({filteredTransactions.length}{' '}
                catatan)
              </Text>
              <Text style={styles.activeFilterSummary} numberOfLines={1}>
                Masuk {formatIDR(filteredSummary.totalIncome)} • Keluar{' '}
                {formatIDR(filteredSummary.totalExpense)}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setFilter(DEFAULT_TRANSACTION_FILTER);
                setSearchQuery('');
              }}
              style={styles.clearFilterBtn}
            >
              <Text style={styles.clearFilterText}>Reset</Text>
            </Pressable>
          </View>
        ) : null}

        {viewMode === 'daily' ? (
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
                    onPress={handlePressTransaction}
                    isLast={isLast}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBadge}>
                  <BookOpen
                    size={28}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {searchQuery.trim() || hasActiveFilter
                    ? 'Transaksi tidak ditemukan'
                    : 'Belum ada catatan transaksi'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  {searchQuery.trim() || hasActiveFilter
                    ? `Tidak ada catatan yang cocok dengan pencarian/filter pada ${formatMonthYear(selectedMonth)}.`
                    : `Tekan tombol + di kanan bawah untuk mencatat pengeluaran, pemasukan, atau pindah saldo pada ${formatMonthYear(selectedMonth)}.`}
                </Text>
              </View>
            }
          />
        ) : viewMode === 'calendar' ? (
          <CalendarTransactionsView
            monthStr={selectedMonth}
            transactions={filteredTransactions}
            selectedDateStr={selectedCalendarDate}
            onSelectDate={setSelectedCalendarDate}
            onPressTransaction={handlePressTransaction}
          />
        ) : (
          <YearlySummaryView
            year={selectedYear}
            onOpenMonthInDaily={handleOpenMonthFromYearly}
          />
        )}

        <FloatingActionButton onPress={handleOpenAdd} />
      </View>

      <TransactionFilterModal
        visible={isFilterOpen}
        value={filter}
        accounts={accounts}
        categories={categories}
        onApply={setFilter}
        onClose={() => setIsFilterOpen(false)}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.surface.header,
    },
    topHeader: {
      backgroundColor: theme.surface.header,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    brandLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    brandTitle: {
      ...typography.screenTitle,
      color: theme.text.onPrimary,
      letterSpacing: 0.3,
    },
    headerSpacer: {
      width: 36,
      height: 36,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    activeFilterBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.brand.accentSoftBg,
      borderBottomWidth: 1,
      borderBottomColor: theme.brand.accentSoftBorder,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.xs + 2,
    },
    activeFilterInfo: {
      flex: 1,
      marginRight: spacing.sm,
    },
    activeFilterText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.brand.tint,
    },
    activeFilterSummary: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 1,
    },
    clearFilterText: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: theme.brand.accent,
    },
    clearFilterBtn: {
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
    },
    searchToggleBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchToggleBtnActive: {
      backgroundColor: theme.brand.accent,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      marginBottom: spacing.sm,
    },
    searchInput: {
      flex: 1,
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.onPrimary,
      paddingVertical: 4,
    },
    monthSwitcher: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    monthButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthButtonPressed: {
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
    },
    monthLabel: {
      ...typography.screenTitle,
      fontSize: 18,
      fontVariant: ['tabular-nums'],
      color: theme.text.onPrimary,
    },
    viewTabs: {
      flexDirection: 'row',
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      padding: 3,
      marginBottom: spacing.md,
    },
    viewTabItem: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    viewTabItemActive: {
      backgroundColor: theme.surface.headerPillActive,
    },
    viewTabText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: 'rgba(248, 245, 238, 0.78)',
    },
    viewTabTextActive: {
      color: theme.surface.headerPillText,
    },
    summaryCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    summaryCol: {
      flex: 1,
      alignItems: 'center',
      paddingHorizontal: spacing.xs,
    },
    summaryDivider: {
      width: 1,
      height: 28,
      backgroundColor: theme.border.default,
    },
    summaryLabel: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginBottom: 2,
    },
    summaryValue: {
      ...typography.amountRow,
      fontSize: 13,
    },
    listContainer: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 96,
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
      fontSize: 22,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.text.primary,
      minWidth: 28,
    },
    weekdayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    weekdayText: {
      ...typography.sectionHeader,
      color: theme.text.primary,
    },
    todayBadge: {
      backgroundColor: theme.brand.accent,
      borderRadius: radius.pill,
      paddingHorizontal: 7,
      paddingVertical: 1,
    },
    todayBadgeText: {
      fontSize: 10,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    monthYearSub: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
    },
    sectionSubtotals: {
      alignItems: 'flex-end',
      gap: 1,
    },
    dayIncomeText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.income,
    },
    dayExpenseText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.expense,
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
    emptyIconBadge: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
      marginBottom: spacing.xs,
      textAlign: 'center',
    },
    emptySubtitle: {
      ...typography.bodyCaption,
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
      textAlign: 'center',
    },
  });
