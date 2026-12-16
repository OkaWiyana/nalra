import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  BarChart,
  PieChart,
  type barDataItem,
  type pieDataItem,
} from 'react-native-gifted-charts';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Flame,
  Pencil,
  PieChart as PieChartIcon,
  ReceiptText,
} from 'lucide-react-native';
import { AccountFormModal } from '../components/AccountFormModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { FloatingActionButton } from '../components/FloatingActionButton';
import { TransactionItem } from '../components/TransactionItem';
import {
  getCategoryStatsByDateRange,
  getTransactionsByAccountAndDateRange,
} from '../database/queries';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import {
  layout,
  radius,
  spacing,
  typography,
  type ThemeColors,
} from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type {
  CategoryStatItem,
  CategoryType,
  DailyTransactionGroup,
  StatsPeriod,
  TransactionWithDetails,
} from '../types/finance';
import {
  formatCompactIDR,
  formatIDR,
  roundCurrency,
} from '../utils/currency';
import {
  INDONESIAN_MONTHS_SHORT,
  formatDateSectionHeader,
  getStatsPeriodRange,
  parseDateStr,
  shiftStatsAnchorDate,
  toDateStr,
} from '../utils/date';

type ScreenRouteProp = RouteProp<RootStackParamList, 'AccountDetail'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

type DetailTab = 'report' | 'history';

interface TrendBucket {
  key: string;
  label: string;
  fullLabel: string;
  inflow: number;
  outflow: number;
}

interface TransactionSection extends DailyTransactionGroup {
  data: TransactionWithDetails[];
}

const PERIOD_OPTIONS: ReadonlyArray<{ value: StatsPeriod; label: string }> = [
  { value: 'daily', label: 'Harian' },
  { value: 'weekly', label: 'Mingguan' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'yearly', label: 'Tahunan' },
];

const WEEKDAY_SHORT_MON_FIRST = [
  'Sen',
  'Sel',
  'Rab',
  'Kam',
  'Jum',
  'Sab',
  'Min',
] as const;

function getAccountFlow(
  tx: Pick<TransactionWithDetails, 'type' | 'account_id' | 'to_account_id' | 'amount'>,
  accountId: number
): { inflow: number; outflow: number } {
  const amt = roundCurrency(tx.amount);
  if (tx.type === 'income') {
    return { inflow: amt, outflow: 0 };
  }
  if (tx.type === 'expense') {
    return { inflow: 0, outflow: amt };
  }
  if (tx.to_account_id === accountId && tx.account_id !== accountId) {
    return { inflow: amt, outflow: 0 };
  }
  if (tx.account_id === accountId) {
    return { inflow: 0, outflow: amt };
  }
  return { inflow: 0, outflow: 0 };
}

function buildTrendBuckets(
  period: StatsPeriod,
  anchorDateStr: string,
  transactions: readonly TransactionWithDetails[],
  accountId: number
): TrendBucket[] {
  if (period === 'daily') {
    let inflow = 0;
    let outflow = 0;
    for (const tx of transactions) {
      const flow = getAccountFlow(tx, accountId);
      inflow = roundCurrency(inflow + flow.inflow);
      outflow = roundCurrency(outflow + flow.outflow);
    }
    return [
      {
        key: anchorDateStr,
        label: 'Hari ini',
        fullLabel: anchorDateStr,
        inflow,
        outflow,
      },
    ];
  }

  if (period === 'weekly') {
    const anchor = parseDateStr(anchorDateStr);
    const weekday = anchor.getDay();
    const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
    const monday = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + diffToMonday
    );

    const buckets: TrendBucket[] = [];
    const indexByDate = new Map<string, number>();

    for (let i = 0; i < 7; i++) {
      const d = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() + i
      );
      const dateStr = toDateStr(d);
      const dayLabel = WEEKDAY_SHORT_MON_FIRST[i] ?? '';
      indexByDate.set(dateStr, i);
      buckets.push({
        key: dateStr,
        label: dayLabel,
        fullLabel: `${dayLabel}, ${d.getDate()} ${INDONESIAN_MONTHS_SHORT[d.getMonth()] ?? ''}`,
        inflow: 0,
        outflow: 0,
      });
    }

    for (const tx of transactions) {
      const idx = indexByDate.get(tx.date_str);
      if (idx === undefined) {
        continue;
      }
      const flow = getAccountFlow(tx, accountId);
      buckets[idx].inflow = roundCurrency(buckets[idx].inflow + flow.inflow);
      buckets[idx].outflow = roundCurrency(buckets[idx].outflow + flow.outflow);
    }

    return buckets;
  }

  if (period === 'monthly') {
    const anchor = parseDateStr(anchorDateStr);
    const daysInMonth = new Date(
      anchor.getFullYear(),
      anchor.getMonth() + 1,
      0
    ).getDate();

    const buckets: TrendBucket[] = [
      { key: 'w1', label: 'Mg 1', fullLabel: 'Tanggal 1–7', inflow: 0, outflow: 0 },
      { key: 'w2', label: 'Mg 2', fullLabel: 'Tanggal 8–14', inflow: 0, outflow: 0 },
      { key: 'w3', label: 'Mg 3', fullLabel: 'Tanggal 15–21', inflow: 0, outflow: 0 },
      {
        key: 'w4',
        label: 'Mg 4',
        fullLabel: `Tanggal 22–${daysInMonth}`,
        inflow: 0,
        outflow: 0,
      },
    ];

    for (const tx of transactions) {
      const dayNum = Number.parseInt(tx.date_str.slice(8, 10), 10) || 1;
      const idx = dayNum <= 7 ? 0 : dayNum <= 14 ? 1 : dayNum <= 21 ? 2 : 3;
      const flow = getAccountFlow(tx, accountId);
      buckets[idx].inflow = roundCurrency(buckets[idx].inflow + flow.inflow);
      buckets[idx].outflow = roundCurrency(buckets[idx].outflow + flow.outflow);
    }

    return buckets;
  }

  // yearly: 12 bulan (Jan–Des)
  const year = parseDateStr(anchorDateStr).getFullYear();
  const buckets: TrendBucket[] = INDONESIAN_MONTHS_SHORT.map((mShort, idx) => ({
    key: `${year}-${String(idx + 1).padStart(2, '0')}`,
    label: mShort,
    fullLabel: `${mShort} ${year}`,
    inflow: 0,
    outflow: 0,
  }));

  for (const tx of transactions) {
    const monthNum = Number.parseInt(tx.date_str.slice(5, 7), 10);
    const idx = monthNum - 1;
    if (idx < 0 || idx >= 12) {
      continue;
    }
    const flow = getAccountFlow(tx, accountId);
    buckets[idx].inflow = roundCurrency(buckets[idx].inflow + flow.inflow);
    buckets[idx].outflow = roundCurrency(buckets[idx].outflow + flow.outflow);
  }

  return buckets;
}

function groupAccountTransactionsByDate(
  transactions: readonly TransactionWithDetails[],
  accountId: number
): TransactionSection[] {
  const map = new Map<string, TransactionSection>();

  for (const tx of transactions) {
    let section = map.get(tx.date_str);
    if (!section) {
      section = {
        dateStr: tx.date_str,
        dayIncome: 0,
        dayExpense: 0,
        items: [],
        data: [],
      };
      map.set(tx.date_str, section);
    }

    const flow = getAccountFlow(tx, accountId);
    section.dayIncome = roundCurrency(section.dayIncome + flow.inflow);
    section.dayExpense = roundCurrency(section.dayExpense + flow.outflow);
    section.items.push(tx);
    section.data.push(tx);
  }

  return Array.from(map.values());
}

export function AccountDetailScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<ScreenRouteProp>();

  const { accountId } = route.params;

  const accounts = useFinanceStore((s) => s.accounts);
  const archivedAccounts = useFinanceStore((s) => s.archivedAccounts);
  const storeTransactions = useFinanceStore((s) => s.transactions);

  const account = useMemo(
    () =>
      accounts.find((a) => a.id === accountId) ??
      archivedAccounts.find((a) => a.id === accountId) ??
      null,
    [accounts, archivedAccounts, accountId]
  );

  const [period, setPeriod] = useState<StatsPeriod>('monthly');
  const [anchorDateStr, setAnchorDateStr] = useState<string>(() =>
    toDateStr(new Date())
  );
  const [activeTab, setActiveTab] = useState<DetailTab>('report');
  const [statType, setStatType] = useState<CategoryType>('expense');
  const [focusedPieIndex, setFocusedPieIndex] = useState<number | null>(null);
  const [selectedBucketIdx, setSelectedBucketIdx] = useState<number | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [periodTransactions, setPeriodTransactions] = useState<
    TransactionWithDetails[]
  >([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStatItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!account) {
      navigation.goBack();
    }
  }, [account, navigation]);

  const periodRange = useMemo(
    () => getStatsPeriodRange(period, anchorDateStr),
    [period, anchorDateStr]
  );

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setFocusedPieIndex(null);
    setSelectedBucketIdx(null);

    void Promise.all([
      getTransactionsByAccountAndDateRange(
        accountId,
        periodRange.startDateStr,
        periodRange.endDateStr
      ),
      getCategoryStatsByDateRange(
        periodRange.startDateStr,
        periodRange.endDateStr,
        statType,
        accountId,
        ''
      ),
    ])
      .then(([txRows, statRows]) => {
        if (active) {
          setPeriodTransactions(txRows);
          setCategoryStats(statRows);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setPeriodTransactions([]);
          setCategoryStats([]);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [
    accountId,
    periodRange.startDateStr,
    periodRange.endDateStr,
    statType,
    storeTransactions,
  ]);

  const flowSummary = useMemo(() => {
    let totalInflow = 0;
    let totalOutflow = 0;

    for (const tx of periodTransactions) {
      const flow = getAccountFlow(tx, accountId);
      totalInflow = roundCurrency(totalInflow + flow.inflow);
      totalOutflow = roundCurrency(totalOutflow + flow.outflow);
    }

    return {
      totalInflow,
      totalOutflow,
      netCashflow: roundCurrency(totalInflow - totalOutflow),
    };
  }, [periodTransactions, accountId]);

  const trendBuckets = useMemo(
    () =>
      buildTrendBuckets(period, anchorDateStr, periodTransactions, accountId),
    [period, anchorDateStr, periodTransactions, accountId]
  );

  const hasTrendActivity = useMemo(
    () => trendBuckets.some((b) => b.inflow > 0 || b.outflow > 0),
    [trendBuckets]
  );

  const barChartData: barDataItem[] = useMemo(() => {
    if (period === 'daily') {
      return [
        {
          value: flowSummary.totalInflow,
          label: 'Masuk',
          frontColor: theme.semantic.income,
          spacing: 28,
          labelWidth: 64,
          labelTextStyle: { color: theme.text.secondary, fontSize: 11 },
          onPress: () => setSelectedBucketIdx(0),
        },
        {
          value: flowSummary.totalOutflow,
          label: 'Keluar',
          frontColor: theme.semantic.expense,
          spacing: 16,
          labelWidth: 64,
          labelTextStyle: { color: theme.text.secondary, fontSize: 11 },
          onPress: () => setSelectedBucketIdx(0),
        },
      ];
    }

    const items: barDataItem[] = [];
    const barSpacing = period === 'yearly' ? 14 : period === 'weekly' ? 16 : 22;
    const labelW = period === 'yearly' ? 30 : period === 'weekly' ? 34 : 44;

    trendBuckets.forEach((bucket, index) => {
      items.push({
        value: bucket.inflow,
        label: bucket.label,
        frontColor: theme.semantic.income,
        spacing: 4,
        labelWidth: labelW,
        labelTextStyle: {
          color:
            selectedBucketIdx === index
              ? theme.brand.tint
              : theme.text.secondary,
          fontSize: 10,
          fontWeight: selectedBucketIdx === index ? '700' : '500',
        },
        onPress: () =>
          setSelectedBucketIdx((prev) => (prev === index ? null : index)),
      });
      items.push({
        value: bucket.outflow,
        frontColor: theme.semantic.expense,
        spacing: barSpacing,
        onPress: () =>
          setSelectedBucketIdx((prev) => (prev === index ? null : index)),
      });
    });

    return items;
  }, [period, flowSummary, trendBuckets, selectedBucketIdx, theme]);

  const pieData: pieDataItem[] = useMemo(
    () =>
      categoryStats.map((item, index) => ({
        value: item.totalAmount,
        color: item.color,
        focused: focusedPieIndex === index,
        onPress: () =>
          setFocusedPieIndex((prev) => (prev === index ? null : index)),
      })),
    [categoryStats, focusedPieIndex]
  );

  const focusedCategory =
    focusedPieIndex !== null ? (categoryStats[focusedPieIndex] ?? null) : null;
  const topCategory = categoryStats[0] ?? null;

  const categoryGrandTotal = useMemo(
    () => categoryStats.reduce((sum, item) => sum + item.totalAmount, 0),
    [categoryStats]
  );

  const sections = useMemo(
    () => groupAccountTransactionsByDate(periodTransactions, accountId),
    [periodTransactions, accountId]
  );

  const selectedBucket =
    selectedBucketIdx !== null ? (trendBuckets[selectedBucketIdx] ?? null) : null;

  if (!account) {
    return null;
  }

  const handleStepPeriod = (delta: number) => {
    setAnchorDateStr((prev) => shiftStatsAnchorDate(period, prev, delta));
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
      accountId: account.id,
      accountName: account.name,
      totalAmount: item.totalAmount,
      percentage: item.percentage,
    });
  };

  const handleAddTransaction = () => {
    const todayStr = toDateStr(new Date());
    const initialDateStr =
      todayStr >= periodRange.startDateStr && todayStr <= periodRange.endDateStr
        ? todayStr
        : periodRange.startDateStr;

    navigation.navigate('TransactionForm', {
      initialType: 'expense',
      initialDateStr,
      initialAccountId: account.id,
    });
  };

  const handlePressTransaction = (tx: TransactionWithDetails) => {
    navigation.navigate('TransactionForm', { transaction: tx });
  };

  const netColor =
    flowSummary.netCashflow > 0
      ? theme.semantic.income
      : flowSummary.netCashflow < 0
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

  const renderReportTab = () => (
    <ScrollView
      contentContainerStyle={styles.reportScrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Card 1: Grafik Tren Arus Kas */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View>
            <Text style={styles.cardTitle}>Grafik Arus Uang</Text>
            <Text style={styles.cardSubtitle}>
              {period === 'daily'
                ? 'Perbandingan masuk & keluar hari ini'
                : period === 'weekly'
                  ? 'Perbandingan harian dalam minggu ini'
                  : period === 'monthly'
                    ? 'Tren per minggu dalam bulan ini'
                    : 'Tren bulanan Januari–Desember'}
            </Text>
          </View>
          <View style={styles.legendInline}>
            <View style={styles.legendChip}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: theme.semantic.income },
                ]}
              />
              <Text style={styles.legendChipText}>Masuk</Text>
            </View>
            <View style={styles.legendChip}>
              <View
                style={[
                  styles.legendDot,
                  { backgroundColor: theme.semantic.expense },
                ]}
              />
              <Text style={styles.legendChipText}>Keluar</Text>
            </View>
          </View>
        </View>

        {hasTrendActivity ? (
          <>
            <View style={styles.barChartWrapper}>
              <BarChart
                data={barChartData}
                barWidth={period === 'daily' ? 34 : period === 'yearly' ? 9 : 11}
                initialSpacing={period === 'daily' ? 36 : 12}
                endSpacing={14}
                noOfSections={4}
                height={155}
                barBorderTopLeftRadius={4}
                barBorderTopRightRadius={4}
                xAxisThickness={1}
                xAxisColor={theme.border.default}
                yAxisThickness={0}
                rulesType="dashed"
                rulesColor={theme.border.default}
                yAxisLabelWidth={46}
                yAxisTextStyle={styles.axisText}
                formatYLabel={(val) => {
                  const num = Number(val);
                  return num === 0 ? '0' : formatCompactIDR(num);
                }}
                isAnimated
                animationDuration={350}
              />
            </View>

            {selectedBucket ? (
              <View style={styles.bucketFocusBox}>
                <Text style={styles.bucketFocusTitle}>
                  {selectedBucket.fullLabel}
                </Text>
                <View style={styles.bucketFocusAmounts}>
                  <Text
                    style={[
                      styles.bucketFocusVal,
                      { color: theme.semantic.income },
                    ]}
                  >
                    Masuk {formatIDR(selectedBucket.inflow)}
                  </Text>
                  <Text
                    style={[
                      styles.bucketFocusVal,
                      { color: theme.semantic.expense },
                    ]}
                  >
                    Keluar {formatIDR(selectedBucket.outflow)}
                  </Text>
                </View>
              </View>
            ) : period !== 'daily' ? (
              <Text style={styles.chartHintText}>
                Ketuk batang grafik untuk melihat nominal rinci.
              </Text>
            ) : null}
          </>
        ) : (
          <View style={styles.emptySectionBox}>
            <BarChart3
              size={24}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
            <Text style={styles.emptySectionText}>
              Belum ada pergerakan dana pada {periodRange.label}.
            </Text>
          </View>
        )}
      </View>

      {/* Card 2: Distribusi Kategori */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <View style={styles.cardTitleBlock}>
            <Text style={styles.cardTitle}>Dipakai Untuk Apa?</Text>
            <Text style={styles.cardSubtitle}>
              Rincian kategori khusus {account.name}
            </Text>
          </View>
        </View>

        <View style={styles.catTypeToggle}>
          {(
            [
              { value: 'expense', label: 'Pengeluaran' },
              { value: 'income', label: 'Pemasukan' },
            ] as const
          ).map((opt) => {
            const active = statType === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setStatType(opt.value)}
                style={[
                  styles.catTypeItem,
                  active && styles.catTypeItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.catTypeText,
                    active && styles.catTypeTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {categoryStats.length > 0 ? (
          <>
            {topCategory ? (
              <Pressable
                onPress={() => handleOpenCategory(topCategory)}
                style={styles.insightBanner}
              >
                <View style={styles.insightIconBadge}>
                  <Flame
                    size={15}
                    color={theme.brand.accent}
                    strokeWidth={2.2}
                  />
                </View>
                <Text style={styles.insightText}>
                  {statType === 'expense'
                    ? `${account.name} paling banyak untuk `
                    : `Pemasukan terbesar ke ${account.name}: `}
                  <Text style={styles.insightHighlight}>
                    {topCategory.categoryName}
                  </Text>{' '}
                  (
                  <Text style={styles.tabularText}>
                    {topCategory.percentage.toFixed(1).replace('.', ',')}%
                  </Text>
                  )
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.pieWrapper}>
              <PieChart
                data={pieData}
                donut
                radius={82}
                innerRadius={52}
                innerCircleColor={theme.surface.card}
                focusOnPress
                toggleFocusOnPress
                isAnimated
                animationDuration={400}
                strokeWidth={2}
                strokeColor={theme.surface.card}
                centerLabelComponent={() => (
                  <View style={styles.centerLabel}>
                    <Text style={styles.centerCaption} numberOfLines={1}>
                      {focusedCategory
                        ? focusedCategory.categoryName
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
                        focusedCategory
                          ? focusedCategory.totalAmount
                          : categoryGrandTotal
                      )}
                    </Text>
                    {focusedCategory ? (
                      <Text style={styles.centerPercent}>
                        {focusedCategory.percentage.toFixed(1).replace('.', ',')}%
                      </Text>
                    ) : null}
                  </View>
                )}
              />
            </View>

            <View style={styles.categoryList}>
              {categoryStats.map((item, idx) => {
                const progressWidth = Math.max(4, Math.min(item.percentage, 100));
                const isLast = idx === categoryStats.length - 1;
                return (
                  <Pressable
                    key={String(item.categoryId ?? 'uncategorized')}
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
                            { backgroundColor: `${item.color}22` },
                          ]}
                        >
                          <CategoryIcon
                            name={item.categoryIcon}
                            size={17}
                            color={item.color}
                          />
                        </View>
                        <View style={styles.categoryMeta}>
                          <Text style={styles.categoryName} numberOfLines={1}>
                            {item.categoryName}
                          </Text>
                          <Text style={styles.categoryCount}>
                            <Text style={styles.tabularText}>
                              {item.transactionCount}
                            </Text>{' '}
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
                          size={15}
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
                );
              })}
            </View>
          </>
        ) : (
          <View style={styles.emptySectionBox}>
            <PieChartIcon
              size={24}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
            <Text style={styles.emptySectionText}>
              Belum ada {statType === 'expense' ? 'pengeluaran' : 'pemasukan'}{' '}
              berkategori dari {account.name} pada {periodRange.label}.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <View style={styles.topBarRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.headerIconBtn}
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

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {account.name}
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {account.group_name}
              {account.note ? ` • ${account.note}` : ''}
            </Text>
          </View>

          <Pressable
            onPress={() => setIsEditModalOpen(true)}
            style={styles.headerIconBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Edit aset"
          >
            <Pencil
              size={18}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <View style={styles.balanceRow}>
          <View>
            <Text style={styles.balanceCaption}>Saldo Saat Ini</Text>
            <Text
              style={[
                styles.balanceAmount,
                account.balance < 0 && { color: theme.semantic.expense },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatIDR(account.balance)}
            </Text>
          </View>

          {account.is_archived !== 0 ? (
            <View style={styles.archivedBadge}>
              <Archive size={12} color={theme.brand.accent} strokeWidth={2} />
              <Text style={styles.archivedBadgeText}>Diarsipkan</Text>
            </View>
          ) : null}
        </View>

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

        {/* Navigator < Periode > */}
        <View style={styles.periodSwitcher}>
          <Pressable
            onPress={() => handleStepPeriod(-1)}
            style={({ pressed }) => [
              styles.periodNavBtn,
              pressed && styles.periodNavBtnPressed,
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

          <Text style={styles.periodLabel} numberOfLines={1}>
            {periodRange.label}
          </Text>

          <Pressable
            onPress={() => handleStepPeriod(1)}
            style={({ pressed }) => [
              styles.periodNavBtn,
              pressed && styles.periodNavBtnPressed,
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

        {/* Ringkasan Arus Masuk / Keluar / Selisih Aset pada Periode */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Masuk</Text>
            <Text
              style={[styles.summaryValue, { color: theme.semantic.income }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatIDR(flowSummary.totalInflow)}
            </Text>
          </View>

          <View style={styles.summaryDivider} />

          <View style={styles.summaryCol}>
            <Text style={styles.summaryLabel}>Keluar</Text>
            <Text
              style={[styles.summaryValue, { color: theme.semantic.expense }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatIDR(flowSummary.totalOutflow)}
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
              {formatIDR(flowSummary.netCashflow, { showSign: true })}
            </Text>
          </View>
        </View>

        {/* Sub-tab: Grafik | Riwayat */}
        <View style={styles.viewTabs}>
          <Pressable
            onPress={() => setActiveTab('report')}
            style={[
              styles.viewTabItem,
              activeTab === 'report' && styles.viewTabItemActive,
            ]}
          >
            <Text
              style={[
                styles.viewTabText,
                activeTab === 'report' && styles.viewTabTextActive,
              ]}
            >
              Laporan & Grafik
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setActiveTab('history')}
            style={[
              styles.viewTabItem,
              activeTab === 'history' && styles.viewTabItemActive,
            ]}
          >
            <Text
              style={[
                styles.viewTabText,
                activeTab === 'history' && styles.viewTabTextActive,
              ]}
            >
              Riwayat ({periodTransactions.length})
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.body}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={theme.brand.tint} />
          </View>
        ) : activeTab === 'report' ? (
          renderReportTab()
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
                    onPress={handlePressTransaction}
                    isLast={isLast}
                  />
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBadge}>
                  <ReceiptText
                    size={26}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </View>
                <Text style={styles.emptyTitle}>Belum ada catatan</Text>
                <Text style={styles.emptySubtitle}>
                  Belum ada transaksi masuk, keluar, atau pindah saldo di{' '}
                  {account.name} pada {periodRange.label}.
                </Text>
              </View>
            }
          />
        )}

        <FloatingActionButton onPress={handleAddTransaction} />
      </View>

      <AccountFormModal
        visible={isEditModalOpen}
        account={account}
        onClose={() => setIsEditModalOpen(false)}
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
      paddingTop: spacing.xs,
      paddingBottom: spacing.md,
    },
    topBarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    headerIconBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerCenter: {
      flex: 1,
      alignItems: 'center',
      marginHorizontal: spacing.sm,
    },
    headerTitle: {
      ...typography.screenTitle,
      fontSize: 18,
      color: theme.text.onPrimary,
    },
    headerSubtitle: {
      ...typography.bodyCaption,
      color: 'rgba(248, 245, 238, 0.75)',
      marginTop: 1,
    },
    balanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
      paddingHorizontal: 2,
    },
    balanceCaption: {
      ...typography.bodyCaption,
      color: 'rgba(248, 245, 238, 0.72)',
    },
    balanceAmount: {
      ...typography.displayAmount,
      fontSize: 25,
      lineHeight: 30,
      color: theme.text.onPrimary,
      marginTop: 2,
    },
    archivedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 4,
      borderRadius: radius.pill,
      backgroundColor: 'rgba(222, 154, 82, 0.16)',
      borderWidth: 1,
      borderColor: 'rgba(222, 154, 82, 0.4)',
    },
    archivedBadgeText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '600',
      color: theme.brand.accent,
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
    periodSwitcher: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.sm,
    },
    periodNavBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    periodNavBtnPressed: {
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
    },
    periodLabel: {
      ...typography.screenTitle,
      fontSize: 16,
      fontVariant: ['tabular-nums'],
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
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      borderWidth: 1,
      borderColor: theme.border.default,
      marginBottom: spacing.sm,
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
    viewTabs: {
      flexDirection: 'row',
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      padding: 3,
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
      fontVariant: ['tabular-nums'],
      color: 'rgba(248, 245, 238, 0.78)',
    },
    viewTabTextActive: {
      color: theme.surface.headerPillText,
    },
    body: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    loadingBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    reportScrollContent: {
      padding: spacing.lg,
      paddingBottom: 96,
      gap: spacing.md,
    },
    card: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.lg,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
      gap: spacing.sm,
    },
    cardTitleBlock: {
      flex: 1,
    },
    cardTitle: {
      ...typography.screenTitle,
      fontSize: 16,
      color: theme.text.primary,
    },
    cardSubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 2,
    },
    legendInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingTop: 2,
    },
    legendChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendChipText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    barChartWrapper: {
      paddingTop: spacing.xs,
      overflow: 'hidden',
    },
    axisText: {
      color: theme.text.secondary,
      fontSize: 10,
      fontVariant: ['tabular-nums'],
    },
    bucketFocusBox: {
      marginTop: spacing.md,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    bucketFocusTitle: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: theme.text.primary,
    },
    bucketFocusAmounts: {
      alignItems: 'flex-end',
      gap: 2,
    },
    bucketFocusVal: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    chartHintText: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: spacing.sm,
    },
    catTypeToggle: {
      flexDirection: 'row',
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      padding: 3,
      marginBottom: spacing.md,
    },
    catTypeItem: {
      flex: 1,
      paddingVertical: 6,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    catTypeItemActive: {
      backgroundColor: theme.brand.primary,
    },
    catTypeText: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    catTypeTextActive: {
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
      paddingVertical: spacing.sm,
      marginBottom: spacing.md,
    },
    insightIconBadge: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: theme.isDark ? '#382B1D' : '#FDE8CE',
      alignItems: 'center',
      justifyContent: 'center',
    },
    insightText: {
      ...typography.bodyCaption,
      fontSize: 12,
      lineHeight: 17,
      color: theme.text.primary,
      flex: 1,
    },
    insightHighlight: {
      fontWeight: '700',
      color: theme.brand.tint,
    },
    tabularText: {
      fontVariant: ['tabular-nums'],
    },
    pieWrapper: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.sm,
    },
    centerLabel: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
      width: 92,
    },
    centerCaption: {
      ...typography.bodyCaption,
      fontSize: 10.5,
      color: theme.text.secondary,
      textAlign: 'center',
    },
    centerAmount: {
      ...typography.amountRow,
      fontSize: 13,
      color: theme.text.primary,
      marginTop: 2,
    },
    centerPercent: {
      ...typography.bodyCaption,
      fontSize: 10.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.accent,
      marginTop: 1,
    },
    categoryList: {
      marginTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
    },
    categoryRow: {
      paddingVertical: spacing.md,
    },
    categoryRowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    categoryRowPressed: {
      opacity: 0.78,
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
      width: 34,
      height: 34,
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
      fontSize: 14,
      color: theme.text.primary,
    },
    categoryCount: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 1,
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
      fontSize: 13.5,
      color: theme.text.primary,
    },
    categoryPct: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 1,
    },
    progressTrack: {
      height: 5,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
    },
    emptySectionBox: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.sm,
    },
    emptySectionText: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      color: theme.text.secondary,
      textAlign: 'center',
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
      fontSize: 21,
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
