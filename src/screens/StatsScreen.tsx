import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { PieChart, type pieDataItem } from 'react-native-gifted-charts';
import {
  ChevronLeft,
  ChevronRight,
  CalendarRange,
  Flame,
  PieChart as PieChartIcon,
  Search,
  X,
} from 'lucide-react-native';
import { CategoryIcon } from '../components/CategoryIcon';
import { getCategoryStatsByDateRange } from '../database/queries';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type {
  CategoryStatItem,
  CategoryType,
  StatsPeriod,
} from '../types/finance';
import { formatIDR, roundCurrency } from '../utils/currency';
import {
  getStatsPeriodRange,
  shiftStatsAnchorDate,
  toDateStr,
} from '../utils/date';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const PERIOD_OPTIONS: ReadonlyArray<{ value: StatsPeriod; label: string }> = [
  { value: 'daily', label: 'Harian' },
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'yearly', label: 'Tahunan' },
];

const STAT_TYPES: ReadonlyArray<{ value: CategoryType; label: string }> = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
];

export function StatsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();

  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const transactions = useFinanceStore((s) => s.transactions);
  const selectedMonth = useFinanceStore((s) => s.selectedMonth);
  const resetVersion = useFinanceStore((s) => s.resetVersion);

  const [period, setPeriod] = useState<StatsPeriod>('monthly');
  const [anchorDateStr, setAnchorDateStr] = useState<string>(() =>
    toDateStr(new Date())
  );
  const [statType, setStatType] = useState<CategoryType>('expense');
  const [selectedAccountId, setSelectedAccountId] = useState<number | null>(
    null
  );
  const [stats, setStats] = useState<CategoryStatItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusTick, setFocusTick] = useState(0);

  const prevSelectedMonthRef = useRef<string>(selectedMonth);
  const prevResetVersionRef = useRef<number>(resetVersion);

  // Sinkronkan filter lokal saat data di-reset agar tidak menyisakan ID aset atau pencarian lama
  useEffect(() => {
    if (prevResetVersionRef.current !== resetVersion) {
      prevResetVersionRef.current = resetVersion;
      setSelectedAccountId(null);
      setSearchQuery('');
      setIsSearchOpen(false);
      setFocusedIndex(null);
      setPeriod('monthly');
      setAnchorDateStr(toDateStr(new Date()));
    }
  }, [resetVersion]);

  // Sinkronkan bulan Statistik jika pengguna mengganti bulan aktif di layar Transaksi
  useEffect(() => {
    if (prevSelectedMonthRef.current !== selectedMonth) {
      prevSelectedMonthRef.current = selectedMonth;
      setAnchorDateStr(`${selectedMonth}-01`);
    }
  }, [selectedMonth]);

  // Bersihkan filter aset jika aset tersebut sudah dihapus/diarsipkan atau setelah impor ulang
  useEffect(() => {
    if (
      selectedAccountId !== null &&
      !accounts.some((a) => a.id === selectedAccountId)
    ) {
      setSelectedAccountId(null);
    }
  }, [accounts, selectedAccountId]);

  useFocusEffect(
    useCallback(() => {
      setFocusTick((prev) => prev + 1);
    }, [])
  );

  const trimmedQuery = searchQuery.trim();

  const periodRange = useMemo(
    () => getStatsPeriodRange(period, anchorDateStr),
    [period, anchorDateStr]
  );

  const selectedAccount = useMemo(
    () =>
      selectedAccountId !== null
        ? (accounts.find((a) => a.id === selectedAccountId) ?? null)
        : null,
    [accounts, selectedAccountId]
  );

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setFocusedIndex(null);

    void getCategoryStatsByDateRange(
      periodRange.startDateStr,
      periodRange.endDateStr,
      statType,
      selectedAccountId,
      trimmedQuery
    )
      .then((rows) => {
        if (active) {
          setStats(rows);
          setIsLoading(false);
        }
      })
      .catch((error) => {
        console.error('[Nalra Stats] Gagal memuat statistik:', error);
        if (active) {
          setStats([]);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    periodRange.startDateStr,
    periodRange.endDateStr,
    statType,
    selectedAccountId,
    trimmedQuery,
    transactions,
    categories,
    focusTick,
  ]);

  const totalAmount = useMemo(
    () =>
      roundCurrency(
        stats.reduce((sum, item) => sum + roundCurrency(item.totalAmount), 0)
      ),
    [stats]
  );

  const pieData: pieDataItem[] = useMemo(
    () =>
      stats.map((item, index) => ({
        value: item.totalAmount,
        color: item.color,
        focused: focusedIndex === index,
        onPress: () =>
          setFocusedIndex((prev) => (prev === index ? null : index)),
      })),
    [stats, focusedIndex]
  );

  const focusedItem =
    focusedIndex !== null ? (stats[focusedIndex] ?? null) : null;

  const topCategory = stats[0] ?? null;

  const handleStepPeriod = (delta: number) => {
    setAnchorDateStr((prev) => shiftStatsAnchorDate(period, prev, delta));
  };

  const toggleSearch = () => {
    if (isSearchOpen) {
      setIsSearchOpen(false);
      setSearchQuery('');
    } else {
      setIsSearchOpen(true);
    }
  };

  const handleOpenCategory = (item: CategoryStatItem) => {
    navigation.navigate('CategoryTransactions', {
      categoryId: item.categoryId,
      categoryName: item.categoryName,
      categoryIcon: item.categoryIcon,
      type: statType,
      startDateStr: periodRange.startDateStr,
      endDateStr: periodRange.endDateStr,
      periodLabel: periodRange.label,
      accountId: selectedAccountId,
      accountName: selectedAccount?.name ?? null,
      searchQuery: trimmedQuery || undefined,
      totalAmount: item.totalAmount,
      percentage: item.percentage,
    });
  };

  const renderChartHeader = () => (
    <View>
      <Pressable
        onPress={() =>
          navigation.navigate('Wrapped', {
            initialYear:
              Number.parseInt(anchorDateStr.slice(0, 4), 10) ||
              new Date().getFullYear(),
          })
        }
        style={({ pressed }) => [
          styles.wrappedBanner,
          pressed && styles.wrappedBannerPressed,
        ]}
      >
        <View style={styles.wrappedIconWrap}>
          <CalendarRange size={18} color="#EAB475" strokeWidth={2.2} />
        </View>
        <View style={styles.wrappedContent}>
          <Text style={styles.wrappedTitle}>
            Nalra Wrapped {anchorDateStr.slice(0, 4)}
          </Text>
          <Text style={styles.wrappedSubtitle}>
            Ringkasan arus kas &amp; kebiasaan selama setahun
          </Text>
        </View>
        <ChevronRight size={18} color="#EAB475" strokeWidth={2.2} />
      </Pressable>

      {accounts.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.assetFilterRow}
        >
          <Pressable
            onPress={() => setSelectedAccountId(null)}
            style={[
              styles.assetChip,
              selectedAccountId === null && styles.assetChipActive,
            ]}
          >
            <Text
              style={[
                styles.assetChipText,
                selectedAccountId === null && styles.assetChipTextActive,
              ]}
            >
              Semua Aset
            </Text>
          </Pressable>
          {accounts.map((acc) => {
            const active = selectedAccountId === acc.id;
            return (
              <Pressable
                key={acc.id}
                onPress={() => setSelectedAccountId(acc.id)}
                style={[styles.assetChip, active && styles.assetChipActive]}
              >
                <Text
                  style={[
                    styles.assetChipText,
                    active && styles.assetChipTextActive,
                  ]}
                >
                  {acc.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {stats.length > 0 ? (
        <>
          {topCategory ? (
            <Pressable
              onPress={() => handleOpenCategory(topCategory)}
              style={styles.insightBanner}
            >
              <View style={styles.insightIconBadge}>
                <Flame
                  size={16}
                  color={theme.brand.accent}
                  strokeWidth={2.2}
                />
              </View>
              <Text style={styles.insightText}>
                {statType === 'expense'
                  ? 'Paling boros di '
                  : 'Pemasukan terbesar dari '}
                <Text style={styles.insightHighlight}>
                  {topCategory.categoryName}
                </Text>{' '}
                (
                <Text style={styles.tabularText}>
                  {topCategory.percentage.toFixed(1).replace('.', ',')}%
                </Text>{' '}
                •{' '}
                <Text style={styles.tabularText}>
                  {formatIDR(topCategory.totalAmount)}
                </Text>
                )
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.chartCard}>
            <View style={styles.chartWrapper}>
              <PieChart
                data={pieData}
                donut
                radius={92}
                innerRadius={58}
                innerCircleColor={theme.surface.card}
                focusOnPress
                toggleFocusOnPress
                isAnimated
                animationDuration={450}
                strokeWidth={2}
                strokeColor={theme.surface.card}
                centerLabelComponent={() => (
                  <View style={styles.centerLabel}>
                    <Text style={styles.centerCaption} numberOfLines={1}>
                      {focusedItem
                        ? focusedItem.categoryName
                        : statType === 'expense'
                          ? 'Total Keluar'
                          : 'Total Masuk'}
                    </Text>
                    <Text
                      style={styles.centerAmount}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {formatIDR(
                        focusedItem ? focusedItem.totalAmount : totalAmount
                      )}
                    </Text>
                    {focusedItem ? (
                      <Text style={styles.centerPercent}>
                        {focusedItem.percentage.toFixed(1).replace('.', ',')}%
                      </Text>
                    ) : null}
                  </View>
                )}
              />
            </View>

            <View style={styles.legendGrid}>
              {stats.slice(0, 6).map((item, index) => (
                <Pressable
                  key={String(item.categoryId ?? 'uncategorized')}
                  onPress={() =>
                    setFocusedIndex((prev) => (prev === index ? null : index))
                  }
                  style={styles.legendItem}
                >
                  <View
                    style={[styles.legendDot, { backgroundColor: item.color }]}
                  />
                  <Text style={styles.legendText} numberOfLines={1}>
                    {item.categoryName}
                  </Text>
                  <Text style={styles.legendPct}>
                    {item.percentage.toFixed(0)}%
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.listHeaderRow}>
            <Text style={styles.listSectionTitle}>Rincian Kategori</Text>
            <Text style={styles.listHint}>Ketuk kategori untuk detail</Text>
          </View>
        </>
      ) : null}
    </View>
  );

  const renderCategoryItem = ({
    item,
    index,
  }: {
    item: CategoryStatItem;
    index: number;
  }) => {
    const isFirst = index === 0;
    const isLast = index === stats.length - 1;
    const progressWidth = Math.max(4, Math.min(item.percentage, 100));

    return (
      <View
        style={[
          styles.rowCardWrapper,
          isFirst && styles.rowCardFirst,
          isLast && styles.rowCardLast,
        ]}
      >
        <Pressable
          onPress={() => handleOpenCategory(item)}
          style={({ pressed }) => [
            styles.categoryRow,
            !isLast && styles.categoryRowBorder,
            pressed && styles.categoryRowPressed,
          ]}
        >
          <View style={styles.categoryTopRow}>
            <View style={styles.categoryLeft}>
              <View
                style={[
                  styles.categoryIconBadge,
                  { backgroundColor: `${item.color}1A` },
                ]}
              >
                <CategoryIcon
                  name={item.categoryIcon}
                  size={18}
                  color={item.color}
                />
              </View>
              <View style={styles.categoryMeta}>
                <Text style={styles.categoryName} numberOfLines={1}>
                  {item.categoryName}
                </Text>
                <Text style={styles.categoryCount}>
                  <Text style={styles.tabularText}>{item.transactionCount}</Text>{' '}
                  transaksi
                </Text>
              </View>
            </View>

            <View style={styles.categoryRight}>
              <View style={styles.amountStack}>
                <Text style={styles.categoryAmount}>
                  {formatIDR(item.totalAmount)}
                </Text>
                <Text style={styles.categoryPct}>
                  {item.percentage.toFixed(1).replace('.', ',')}%
                </Text>
              </View>
              <ChevronRight
                size={16}
                color={theme.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progressWidth}%`,
                  backgroundColor: item.color,
                },
              ]}
            />
          </View>
        </Pressable>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <View style={styles.headerTopRow}>
          <Text style={styles.headerTitle}>Statistik</Text>

          <Pressable
            onPress={toggleSearch}
            style={({ pressed }) => [
              styles.searchToggleBtn,
              isSearchOpen && styles.searchToggleBtnActive,
              pressed && styles.monthButtonPressed,
            ]}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              isSearchOpen ? 'Tutup pencarian' : 'Cari catatan di statistik'
            }
          >
            {isSearchOpen ? (
              <X
                size={18}
                color="#FFFFFF"
                strokeWidth={layout.iconStrokeWidth}
              />
            ) : (
              <Search
                size={18}
                color={theme.text.onPrimary}
                strokeWidth={layout.iconStrokeWidth}
              />
            )}
          </Pressable>
        </View>

        {isSearchOpen ? (
          <View style={styles.searchBar}>
            <Search
              size={16}
              color="rgba(248, 245, 238, 0.7)"
              strokeWidth={layout.iconStrokeWidth}
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari keterangan/catatan (mis. bayar kos)..."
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

        {/* Filter Periode: Harian | Mingguan | Bulanan | Tahunan */}
        <View style={styles.periodTabs}>
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setPeriod(opt.value)}
                style={[
                  styles.periodTabItem,
                  active && styles.periodTabItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.periodTabText,
                    active && styles.periodTabTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.monthSwitcher}>
          <Pressable
            onPress={() => handleStepPeriod(-1)}
            style={({ pressed }) => [
              styles.monthButton,
              pressed && styles.monthButtonPressed,
            ]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Periode sebelumnya"
          >
            <ChevronLeft
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Text style={styles.monthLabel} numberOfLines={1}>
            {periodRange.label}
          </Text>

          <Pressable
            onPress={() => handleStepPeriod(1)}
            style={({ pressed }) => [
              styles.monthButton,
              pressed && styles.monthButtonPressed,
            ]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Periode berikutnya"
          >
            <ChevronRight
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <View style={styles.segmentedControl}>
          {STAT_TYPES.map((option) => {
            const active = statType === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setStatType(option.value)}
                style={[
                  styles.segmentItem,
                  active && styles.segmentItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.body}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.brand.tint} />
          </View>
        ) : (
          <FlatList<CategoryStatItem>
            data={stats}
            keyExtractor={(item) => String(item.categoryId ?? 'uncategorized')}
            ListHeaderComponent={renderChartHeader}
            renderItem={renderCategoryItem}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            removeClippedSubviews={Platform.OS === 'android'}
            contentContainerStyle={[
              styles.scrollContent,
              stats.length === 0 && styles.emptyListContent,
            ]}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBadge}>
                  <PieChartIcon
                    size={28}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  Belum ada{' '}
                  {statType === 'expense' ? 'pengeluaran' : 'pemasukan'}
                </Text>
                <Text style={styles.emptySubtitle}>
                  Tidak ada catatan{' '}
                  {statType === 'expense' ? 'pengeluaran' : 'pemasukan'} pada{' '}
                  {periodRange.label}
                  {selectedAccount ? ` untuk aset ${selectedAccount.name}` : ''}
                  {trimmedQuery ? ` dengan kata kunci "${trimmedQuery}"` : ''}.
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
    topHeader: {
      backgroundColor: theme.surface.header,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
    },
    headerTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    headerTitle: {
      ...typography.screenTitle,
      color: theme.text.onPrimary,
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
    periodTabs: {
      flexDirection: 'row',
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      padding: 3,
      marginBottom: spacing.sm,
    },
    periodTabItem: {
      flex: 1,
      paddingVertical: 5,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    periodTabItemActive: {
      backgroundColor: theme.brand.accent,
    },
    periodTabText: {
      ...typography.bodyCaption,
      fontSize: 12,
      fontWeight: '600',
      color: 'rgba(248, 245, 238, 0.78)',
    },
    periodTabTextActive: {
      color: '#FFFFFF',
      fontWeight: '700',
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
      fontSize: 17,
      fontVariant: ['tabular-nums'],
      color: theme.text.onPrimary,
      flex: 1,
      textAlign: 'center',
      marginHorizontal: spacing.sm,
    },
    segmentedControl: {
      flexDirection: 'row',
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      padding: 4,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    segmentItemActive: {
      backgroundColor: theme.surface.headerPillActive,
    },
    segmentText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: 'rgba(248, 245, 238, 0.78)',
    },
    segmentTextActive: {
      color: theme.surface.headerPillText,
    },
    body: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    scrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing['2xl'],
    },
    emptyListContent: {
      flexGrow: 1,
    },
    loadingBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    assetFilterRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingBottom: spacing.md,
    },
    assetChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.card,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    assetChipActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    assetChipText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    assetChipTextActive: {
      color: theme.text.onPrimary,
    },
    insightBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: theme.brand.accentSoftBg,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.brand.accentSoftBorder,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      marginBottom: spacing.md,
    },
    insightIconBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.isDark ? '#382B1D' : '#FDE8CE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    insightText: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.text.primary,
      flex: 1,
    },
    insightHighlight: {
      fontWeight: '700',
      color: theme.brand.tint,
    },
    chartCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    chartWrapper: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
    },
    centerLabel: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
      width: 104,
    },
    centerCaption: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.text.secondary,
      textAlign: 'center',
    },
    centerAmount: {
      ...typography.amountRow,
      fontSize: 14,
      color: theme.text.primary,
      marginTop: 2,
    },
    centerPercent: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.accent,
      marginTop: 1,
    },
    legendGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
      gap: spacing.sm,
    },
    legendItem: {
      width: '48%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    legendText: {
      ...typography.bodyCaption,
      color: theme.text.primary,
      flex: 1,
    },
    legendPct: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    listHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
      paddingHorizontal: 2,
    },
    listSectionTitle: {
      ...typography.sectionHeader,
      color: theme.text.primary,
    },
    listHint: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
    },
    rowCardWrapper: {
      backgroundColor: theme.surface.card,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
    },
    rowCardFirst: {
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      borderTopWidth: 1,
    },
    rowCardLast: {
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      borderBottomWidth: 1,
    },
    categoryRow: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    categoryRowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    categoryRowPressed: {
      backgroundColor: theme.surface.subtle,
    },
    categoryTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    categoryLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      marginRight: spacing.sm,
    },
    categoryIconBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    categoryMeta: {
      flex: 1,
    },
    categoryName: {
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    categoryCount: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 1,
    },
    tabularText: {
      fontVariant: ['tabular-nums'],
    },
    categoryRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    amountStack: {
      alignItems: 'flex-end',
    },
    categoryAmount: {
      ...typography.amountRow,
      color: theme.text.primary,
    },
    categoryPct: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 1,
    },
    progressTrack: {
      height: 6,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
    },
    emptyCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
      alignItems: 'center',
      marginTop: spacing.md,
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
    },
    emptySubtitle: {
      ...typography.bodyCaption,
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
      textAlign: 'center',
    },
    wrappedBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: '#1E352C',
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: 'rgba(234, 180, 117, 0.35)',
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      marginBottom: spacing.md,
    },
    wrappedBannerPressed: {
      opacity: 0.88,
    },
    wrappedIconWrap: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: 'rgba(234, 180, 117, 0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    wrappedContent: {
      flex: 1,
    },
    wrappedTitle: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    wrappedSubtitle: {
      ...typography.bodyCaption,
      color: 'rgba(248, 245, 238, 0.78)',
      marginTop: 2,
    },
  });
