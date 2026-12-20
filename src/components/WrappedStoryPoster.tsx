import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  CalendarCheck,
  Compass,
  Scale,
  ShieldCheck,
  Wallet,
} from 'lucide-react-native';
import type { YearlyWrappedStats } from '../types/finance';
import { formatIDR } from '../utils/currency';
import {
  INDONESIAN_MONTHS,
  INDONESIAN_MONTHS_SHORT,
} from '../utils/date';
import { NalraLogo } from './NalraLogo';

export const STORY_POSTER_WIDTH = 360;
export const STORY_POSTER_HEIGHT = 640;

interface WrappedStoryPosterProps {
  stats: YearlyWrappedStats;
  hideAmounts: boolean;
}

function cleanDisplayLabel(raw: string): string {
  const cleaned = raw
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D\u25A0-\u25FF]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || raw.trim();
}

/**
 * Poster rasio 9:16 (360×640, diekspor ke 1080×1920 PNG) khusus untuk dibagikan
 * ke Instagram Story / WhatsApp Status. Menggunakan allowFontScaling={false}
 * dan ukuran eksplisit agar tidak terpotong di pengaturan font Android apa pun.
 */
export function WrappedStoryPoster({
  stats,
  hideAmounts,
}: WrappedStoryPosterProps) {
  const PersonaIcon =
    stats.personaBadge === 'Surplus Kuat'
      ? ShieldCheck
      : stats.personaBadge === 'Paling Konsisten'
        ? CalendarCheck
        : stats.personaBadge === 'Arus Sehat'
          ? Scale
          : stats.personaBadge === 'Tahun Berani'
            ? Wallet
            : Compass;

  const showMoney = (val: number) =>
    hideAmounts ? 'Rp •••••' : formatIDR(val);

  const peakMonth = stats.mostExpensiveMonth
    ? INDONESIAN_MONTHS[stats.mostExpensiveMonth.monthIndex]
    : '—';

  const savingLabel =
    stats.savingRate === null
      ? '—'
      : `${stats.savingRate >= 0 ? '+' : ''}${stats.savingRate}%`;

  const maxMonthly = Math.max(
    1,
    ...stats.monthlyPoints.map((m) => m.totalExpense)
  );

  return (
    <View style={styles.canvas} collapsable={false}>
      <View style={styles.frame}>
        <View style={styles.topAccent} />

        {/* Header */}
        <View style={styles.topRow}>
          <View style={styles.brandRow}>
            <NalraLogo size={22} withBackground={false} />
            <Text style={styles.brandText} allowFontScaling={false}>
              nalra wrapped
            </Text>
          </View>
          <View style={styles.yearPill}>
            <Text style={styles.yearText} allowFontScaling={false}>
              {stats.year}
            </Text>
          </View>
        </View>

        {/* Persona */}
        <View style={styles.personaBlock}>
          <View style={styles.personaIconBox}>
            <PersonaIcon size={24} color="#EAB475" strokeWidth={2} />
          </View>
          <Text style={styles.eyebrow} allowFontScaling={false}>
            {stats.personaBadge}
          </Text>
          <Text
            style={styles.personaTitle}
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {stats.personaTitle}
          </Text>
          <Text
            style={styles.personaSub}
            allowFontScaling={false}
            numberOfLines={2}
          >
            {stats.personaDescription}
          </Text>
        </View>

        {/* Stats Grid */}
        <View style={styles.gridStack}>
          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Pemasukan
              </Text>
              <Text
                style={[styles.statValue, { color: '#67D49E' }]}
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {showMoney(stats.totalIncome)}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Pengeluaran
              </Text>
              <Text
                style={[styles.statValue, { color: '#F09386' }]}
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {showMoney(stats.totalExpense)}
              </Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Rasio Sisa
              </Text>
              <Text
                style={[styles.statValue, { color: '#EAB475' }]}
                allowFontScaling={false}
              >
                {savingLabel}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Aktivitas Mencatat
              </Text>
              <Text
                style={styles.statValue}
                allowFontScaling={false}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {stats.activeDays} hari • {stats.totalTransactions.toLocaleString('id-ID')} cat.
              </Text>
            </View>
          </View>

          <View style={styles.statsGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Bulan Puncak
              </Text>
              <Text style={styles.statValue} allowFontScaling={false}>
                {peakMonth}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel} allowFontScaling={false}>
                Hari Paling Ramai
              </Text>
              <Text style={styles.statValue} allowFontScaling={false}>
                {stats.busiestWeekday?.dayName ?? '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* Mini Bar Chart */}
        <View style={styles.chartCard}>
          <Text style={styles.sectionLabel} allowFontScaling={false}>
            Ritme Pengeluaran {stats.year}
          </Text>
          <View style={styles.barsRow}>
            {stats.monthlyPoints.map((pt) => {
              const h =
                pt.totalExpense > 0
                  ? Math.max(5, Math.round((pt.totalExpense / maxMonthly) * 34))
                  : 3;
              const isPeak = stats.mostExpensiveMonth?.monthStr === pt.monthStr;
              return (
                <View key={pt.monthStr} style={styles.barCol}>
                  <View style={styles.barSlot}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: h,
                          backgroundColor: isPeak
                            ? '#EAB475'
                            : pt.totalExpense > 0
                              ? 'rgba(248, 245, 238, 0.34)'
                              : 'rgba(248, 245, 238, 0.12)',
                        },
                      ]}
                    />
                  </View>
                  <Text
                    style={[styles.barMonth, isPeak && styles.barMonthPeak]}
                    allowFontScaling={false}
                  >
                    {(INDONESIAN_MONTHS_SHORT[pt.monthIndex] ?? '').slice(0, 1)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Top 3 Categories */}
        {stats.topExpenseCategories.length > 0 ? (
          <View style={styles.catSection}>
            <Text style={styles.sectionLabel} allowFontScaling={false}>
              Top 3 Pengeluaran
            </Text>
            <View style={styles.catList}>
              {stats.topExpenseCategories.map((cat, idx) => (
                <View
                  key={String(cat.categoryId ?? 'none')}
                  style={[styles.catRow, idx === 0 && styles.catRowFirst]}
                >
                  <Text
                    style={[styles.catRank, idx === 0 && styles.catRankFirst]}
                    allowFontScaling={false}
                  >
                    #{idx + 1}
                  </Text>
                  <Text
                    style={styles.catName}
                    allowFontScaling={false}
                    numberOfLines={1}
                  >
                    {cleanDisplayLabel(cat.categoryName)}
                  </Text>
                  <Text style={styles.catPct} allowFontScaling={false}>
                    {cat.percentage.toFixed(1).replace('.', ',')}%
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerTagline} allowFontScaling={false}>
            Sadar arah setiap rupiah
          </Text>
          <Text style={styles.footerMeta} allowFontScaling={false}>
            {hideAmounts ? 'Nominal disembunyikan' : 'nalra • offline'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    width: STORY_POSTER_WIDTH,
    height: STORY_POSTER_HEIGHT,
    backgroundColor: '#13241D',
    padding: 16,
  },
  frame: {
    flex: 1,
    backgroundColor: '#1B3128',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(234, 180, 117, 0.28)',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 14,
    overflow: 'hidden',
  },
  topAccent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#D69148',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  brandText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F8F5EE',
    letterSpacing: -0.2,
  },
  yearPill: {
    backgroundColor: '#EAB475',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  yearText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#162921',
    fontVariant: ['tabular-nums'],
  },
  personaBlock: {
    alignItems: 'center',
    marginBottom: 14,
  },
  personaIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(234, 180, 117, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(234, 180, 117, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  eyebrow: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#EAB475',
    marginBottom: 2,
  },
  personaTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 27,
    marginBottom: 4,
  },
  personaSub: {
    fontSize: 10.5,
    lineHeight: 15,
    color: 'rgba(248, 245, 238, 0.72)',
    textAlign: 'center',
    maxWidth: 270,
  },
  gridStack: {
    gap: 7,
    marginBottom: 11,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 7,
  },
  statBox: {
    flex: 1,
    backgroundColor: 'rgba(13, 25, 20, 0.5)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderWidth: 1,
    borderColor: 'rgba(248, 245, 238, 0.08)',
  },
  statLabel: {
    fontSize: 9.5,
    color: 'rgba(248, 245, 238, 0.62)',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  chartCard: {
    backgroundColor: 'rgba(13, 25, 20, 0.5)',
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(248, 245, 238, 0.08)',
    marginBottom: 11,
  },
  sectionLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(248, 245, 238, 0.62)',
    marginBottom: 6,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  barSlot: {
    width: '100%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '72%',
    borderRadius: 3,
  },
  barMonth: {
    fontSize: 8.5,
    fontWeight: '600',
    color: 'rgba(248, 245, 238, 0.5)',
  },
  barMonthPeak: {
    color: '#EAB475',
    fontWeight: '800',
  },
  catSection: {
    marginBottom: 10,
  },
  catList: {
    gap: 5,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(13, 25, 20, 0.5)',
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(248, 245, 238, 0.07)',
  },
  catRowFirst: {
    backgroundColor: 'rgba(234, 180, 117, 0.14)',
    borderColor: 'rgba(234, 180, 117, 0.35)',
  },
  catRank: {
    width: 20,
    fontSize: 10.5,
    fontWeight: '800',
    color: 'rgba(248, 245, 238, 0.7)',
    fontVariant: ['tabular-nums'],
  },
  catRankFirst: {
    color: '#EAB475',
  },
  catName: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: '#F8F5EE',
  },
  catPct: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#EAB475',
    fontVariant: ['tabular-nums'],
  },
  footer: {
    marginTop: 'auto',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(248, 245, 238, 0.12)',
  },
  footerTagline: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(248, 245, 238, 0.75)',
  },
  footerMeta: {
    fontSize: 9.5,
    color: 'rgba(248, 245, 238, 0.5)',
  },
});
