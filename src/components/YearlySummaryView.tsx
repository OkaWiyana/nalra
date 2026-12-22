import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import {
  getWeeklyBreakdownForMonth,
  getYearlyMonthlyBreakdown,
} from '../database/queries';
import { showNalraDialog } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type {
  MonthlyBreakdownItem,
  WeeklyBreakdownItem,
} from '../types/finance';
import {
  printClosingReport,
  shareClosingReportPdf,
} from '../utils/closingReportPdf';
import { formatIDR } from '../utils/currency';
import { INDONESIAN_MONTHS } from '../utils/date';

interface YearlySummaryViewProps {
  year: number;
  onOpenMonthInDaily: (monthStr: string) => void;
}

export function YearlySummaryView({
  year,
  onOpenMonthInDaily,
}: YearlySummaryViewProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const storeTransactions = useFinanceStore((s) => s.transactions);
  const accounts = useFinanceStore((s) => s.accounts);
  const balanceSummary = useFinanceStore((s) => s.balanceSummary);

  const [monthsData, setMonthsData] = useState<MonthlyBreakdownItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPrinting, setIsPrinting] = useState<'print' | 'pdf' | null>(null);
  const [expandedMonthStr, setExpandedMonthStr] = useState<string | null>(null);
  const [weeklyCache, setWeeklyCache] = useState<
    Record<string, WeeklyBreakdownItem[]>
  >({});

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setWeeklyCache({});

    void getYearlyMonthlyBreakdown(year)
      .then((rows) => {
        if (active) {
          setMonthsData(rows);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setMonthsData([]);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [year, storeTransactions]);

  const handleToggleMonth = async (monthStr: string) => {
    if (expandedMonthStr === monthStr) {
      setExpandedMonthStr(null);
      return;
    }

    setExpandedMonthStr(monthStr);
    if (!weeklyCache[monthStr]) {
      try {
        const weeks = await getWeeklyBreakdownForMonth(monthStr);
        setWeeklyCache((prev) => ({ ...prev, [monthStr]: weeks }));
      } catch {
        // Abaikan jika gagal memuat rincian minggu
      }
    }
  };

  const yearTotals = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let activeMonths = 0;

    for (const m of monthsData) {
      totalIncome += m.totalIncome;
      totalExpense += m.totalExpense;
      if (m.totalIncome > 0 || m.totalExpense > 0) {
        activeMonths += 1;
      }
    }

    const netCashflow = totalIncome - totalExpense;
    const avgMonthlyExpense =
      activeMonths > 0 ? Math.round(totalExpense / activeMonths) : 0;
    const savingsRate =
      totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : 0;

    return {
      totalIncome,
      totalExpense,
      netCashflow,
      avgMonthlyExpense,
      savingsRate,
      activeMonths,
    };
  }, [monthsData]);

  const handleExportClosing = async (mode: 'print' | 'pdf') => {
    if (isPrinting !== null) {
      return;
    }
    setIsPrinting(mode);
    try {
      const payload = {
        year,
        monthsData,
        totalIncome: yearTotals.totalIncome,
        totalExpense: yearTotals.totalExpense,
        netCashflow: yearTotals.netCashflow,
        avgMonthlyExpense: yearTotals.avgMonthlyExpense,
        savingsRate: yearTotals.savingsRate,
        accounts,
        balanceSummary,
      };
      if (mode === 'print') {
        await printClosingReport(payload);
      } else {
        await shareClosingReportPdf(payload);
      }
    } catch (error) {
      showNalraDialog({
        title: mode === 'print' ? 'Gagal Mencetak Laporan' : 'Gagal Membuat PDF',
        message:
          error instanceof Error
            ? error.message
            : 'Terjadi kendala saat menyiapkan dokumen Rekap Tutup Buku.',
        tone: 'danger',
      });
    } finally {
      setIsPrinting(null);
    }
  };

  const renderYearHeader = () => {
    const isSurplus = yearTotals.netCashflow >= 0;
    const hasActivity = yearTotals.activeMonths > 0;

    return (
      <View style={styles.headerBlock}>
        <View style={styles.closingCard}>
          <View style={styles.closingTop}>
            <View style={styles.closingHeaderInfo}>
              <Text style={styles.closingTitle}>Rekap Tutup Buku {year}</Text>
              <Text style={styles.closingSubtitle}>
                Rumus: Total Uang Masuk − Total Uang Keluar
              </Text>
            </View>
            {hasActivity ? (
              <View
                style={[
                  styles.statusPill,
                  isSurplus ? styles.statusSurplus : styles.statusDeficit,
                ]}
              >
                {isSurplus ? (
                  <TrendingUp
                    size={14}
                    color={theme.semantic.income}
                    strokeWidth={2.2}
                  />
                ) : (
                  <TrendingDown
                    size={14}
                    color={theme.semantic.expense}
                    strokeWidth={2.2}
                  />
                )}
                <Text
                  style={[
                    styles.statusText,
                    {
                      color: isSurplus
                        ? theme.semantic.income
                        : theme.semantic.expense,
                    },
                  ]}
                >
                  {isSurplus ? 'Surplus' : 'Defisit'}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.closingRows}>
            <View style={styles.closingRow}>
              <Text style={styles.closingLabel}>Total Uang Masuk</Text>
              <Text
                style={[styles.closingVal, { color: theme.semantic.income }]}
              >
                {formatIDR(yearTotals.totalIncome, { showSign: true })}
              </Text>
            </View>
            <View style={styles.closingRow}>
              <Text style={styles.closingLabel}>Total Uang Keluar</Text>
              <Text
                style={[styles.closingVal, { color: theme.semantic.expense }]}
              >
                -{formatIDR(yearTotals.totalExpense)}
              </Text>
            </View>
            <View style={[styles.closingRow, styles.closingNetRow]}>
              <Text style={styles.closingNetLabel}>Sisa Uang Tahun Ini</Text>
              <Text
                style={[
                  styles.closingNetVal,
                  {
                    color:
                      yearTotals.netCashflow >= 0
                        ? theme.semantic.income
                        : theme.semantic.expense,
                  },
                ]}
              >
                {formatIDR(yearTotals.netCashflow, { showSign: true })}
              </Text>
            </View>
          </View>

          {hasActivity ? (
            <View style={styles.insightBox}>
              <Text style={styles.insightText}>
                {isSurplus
                  ? `Bagus! Pengeluaran Anda masih di bawah pemasukan${yearTotals.totalIncome > 0 ? ` (tersisa ${yearTotals.savingsRate}%)` : ''}.`
                  : `Perhatian: pengeluaran tahun ini melebihi pemasukan sebesar ${formatIDR(Math.abs(yearTotals.netCashflow))}.`}
                {'\n'}Rata-rata keluar:{' '}
                <Text style={styles.insightBold}>
                  {formatIDR(yearTotals.avgMonthlyExpense)} / bulan
                </Text>
                .
              </Text>
            </View>
          ) : null}

          <View style={styles.closingActionsRow}>
            <Pressable
              onPress={() => void handleExportClosing('print')}
              disabled={isPrinting !== null}
              style={({ pressed }) => [
                styles.closingActionBtn,
                pressed && styles.closingActionBtnPressed,
                isPrinting !== null && styles.closingActionBtnDisabled,
              ]}
            >
              {isPrinting === 'print' ? (
                <ActivityIndicator size="small" color={theme.brand.tint} />
              ) : (
                <Printer
                  size={16}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              )}
              <Text style={styles.closingActionText}>Cetak</Text>
            </Pressable>

            <Pressable
              onPress={() => void handleExportClosing('pdf')}
              disabled={isPrinting !== null}
              style={({ pressed }) => [
                styles.closingActionBtn,
                styles.closingActionBtnPrimary,
                pressed && styles.closingActionBtnPressed,
                isPrinting !== null && styles.closingActionBtnDisabled,
              ]}
            >
              {isPrinting === 'pdf' ? (
                <ActivityIndicator size="small" color={theme.text.onPrimary} />
              ) : (
                <FileText
                  size={16}
                  color={theme.text.onPrimary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              )}
              <Text style={styles.closingActionPrimaryText}>Simpan / Bagikan PDF</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.listHeaderRow}>
          <Text style={styles.listSectionTitle}>Rincian Tiap Bulan</Text>
          <Text style={styles.listHint}>Ketuk bulan untuk lihat mingguan</Text>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.loadingBox}>
        <ActivityIndicator size="large" color={theme.brand.tint} />
      </View>
    );
  }

  return (
    <FlatList<MonthlyBreakdownItem>
      data={monthsData}
      keyExtractor={(item) => item.monthStr}
      ListHeaderComponent={renderYearHeader}
      initialNumToRender={12}
      maxToRenderPerBatch={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      contentContainerStyle={styles.listContent}
      renderItem={({ item }) => {
        const isExpanded = expandedMonthStr === item.monthStr;
        const monthName = INDONESIAN_MONTHS[item.monthIndex] ?? '';
        const hasData = item.totalIncome > 0 || item.totalExpense > 0;
        const weeks = weeklyCache[item.monthStr] ?? [];

        return (
          <View style={styles.monthCard}>
            <Pressable
              onPress={() => void handleToggleMonth(item.monthStr)}
              style={({ pressed }) => [
                styles.monthHeader,
                pressed && styles.monthHeaderPressed,
              ]}
            >
              <View style={styles.monthTitleRow}>
                <Text style={styles.monthName}>{monthName}</Text>
                {isExpanded ? (
                  <ChevronUp
                    size={16}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                ) : (
                  <ChevronDown
                    size={16}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                )}
              </View>

              <View style={styles.monthColumns}>
                <View style={styles.monthCol}>
                  <Text style={styles.colLabel}>Masuk</Text>
                  <Text
                    style={[
                      styles.colVal,
                      hasData && item.totalIncome > 0
                        ? { color: theme.semantic.income }
                        : styles.mutedVal,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatIDR(item.totalIncome)}
                  </Text>
                </View>

                <View style={styles.monthCol}>
                  <Text style={styles.colLabel}>Keluar</Text>
                  <Text
                    style={[
                      styles.colVal,
                      hasData && item.totalExpense > 0
                        ? { color: theme.semantic.expense }
                        : styles.mutedVal,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatIDR(item.totalExpense)}
                  </Text>
                </View>

                <View style={styles.monthColRight}>
                  <Text style={styles.colLabel}>Sisa</Text>
                  <Text
                    style={[
                      styles.colVal,
                      !hasData
                        ? styles.mutedVal
                        : item.netCashflow >= 0
                          ? { color: theme.semantic.income }
                          : { color: theme.semantic.expense },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {formatIDR(item.netCashflow, { showSign: true })}
                  </Text>
                </View>
              </View>
            </Pressable>

            {isExpanded ? (
              <View style={styles.weeklyContainer}>
                {weeks.map((week) => (
                  <View key={week.weekNumber} style={styles.weekRow}>
                    <Text style={styles.weekLabel}>{week.label}</Text>
                    <View style={styles.weekAmounts}>
                      {week.totalIncome > 0 ? (
                        <Text style={styles.weekIncome}>
                          +{formatIDR(week.totalIncome).replace('Rp ', 'Rp')}
                        </Text>
                      ) : null}
                      {week.totalExpense > 0 ? (
                        <Text style={styles.weekExpense}>
                          -{formatIDR(week.totalExpense).replace('Rp ', 'Rp')}
                        </Text>
                      ) : null}
                      {week.totalIncome === 0 && week.totalExpense === 0 ? (
                        <Text style={styles.weekEmpty}>Rp 0</Text>
                      ) : null}
                    </View>
                  </View>
                ))}

                <Pressable
                  onPress={() => onOpenMonthInDaily(item.monthStr)}
                  style={styles.openDailyBtn}
                >
                  <Text style={styles.openDailyBtnText}>
                    Lihat Catatan {monthName}
                  </Text>
                  <ArrowRight
                    size={15}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      }}
    />
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    loadingBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listContent: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: 96,
    },
    headerBlock: {
      marginBottom: spacing.xs,
    },
    closingCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    closingTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    closingHeaderInfo: {
      flex: 1,
    },
    closingTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
    },
    closingSubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 2,
    },
    statusPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 4,
      flexShrink: 0,
    },
    statusSurplus: {
      backgroundColor: theme.semantic.incomeBg,
    },
    statusDeficit: {
      backgroundColor: theme.semantic.expenseBg,
    },
    statusText: {
      ...typography.bodyCaption,
      fontWeight: '700',
    },
    closingRows: {
      gap: spacing.xs + 2,
    },
    closingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    closingLabel: {
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.secondary,
    },
    closingVal: {
      ...typography.amountRow,
      fontSize: 14,
    },
    closingNetRow: {
      marginTop: spacing.xs,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
    },
    closingNetLabel: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    closingNetVal: {
      ...typography.amountRow,
      fontSize: 16,
    },
    insightBox: {
      marginTop: spacing.md,
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      padding: spacing.md,
    },
    insightText: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.text.secondary,
    },
    insightBold: {
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.text.primary,
    },
    closingActionsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      paddingTop: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
    },
    closingActionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      backgroundColor: theme.surface.background,
    },
    closingActionBtnPrimary: {
      flex: 1,
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    closingActionBtnPressed: {
      opacity: 0.82,
    },
    closingActionBtnDisabled: {
      opacity: 0.6,
    },
    closingActionText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    closingActionPrimaryText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.onPrimary,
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
    monthCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      marginBottom: spacing.sm,
      overflow: 'hidden',
    },
    monthHeader: {
      padding: spacing.md,
    },
    monthHeaderPressed: {
      backgroundColor: theme.surface.subtle,
    },
    monthTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs + 2,
    },
    monthName: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: theme.text.primary,
    },
    monthColumns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    monthCol: {
      flex: 1,
    },
    monthColRight: {
      flex: 1,
      alignItems: 'flex-end',
    },
    colLabel: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.text.secondary,
    },
    colVal: {
      ...typography.amountRow,
      fontSize: 13,
      marginTop: 1,
    },
    mutedVal: {
      color: theme.text.secondary,
    },
    weeklyContainer: {
      backgroundColor: theme.surface.background,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    weekRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 5,
    },
    weekLabel: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    weekAmounts: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    weekIncome: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.income,
    },
    weekExpense: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.semantic.expense,
    },
    weekEmpty: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    openDailyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: spacing.xs,
      paddingVertical: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
    },
    openDailyBtnText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
    },
  });
