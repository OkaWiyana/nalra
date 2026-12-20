import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Scale,
  Share2,
  ShieldCheck,
  TrendingUp,
  Trophy,
  Wallet,
  X,
} from "lucide-react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import ViewShot, { type ViewShotRef } from "react-native-view-shot";
import { CategoryIcon } from "../components/CategoryIcon";
import { NalraLogo } from "../components/NalraLogo";
import { WrappedStoryPoster } from "../components/WrappedStoryPoster";
import {
  getAvailableTransactionYears,
  getYearlyWrappedStats,
} from "../database/queries";
import type { RootStackParamList } from "../navigation/types";
import { showNalraDialog } from "../store/useDialogStore";
import { radius, spacing } from "../theme/tokens";
import type { YearlyWrappedStats } from "../types/finance";
import { formatIDR } from "../utils/currency";
import {
  formatFullDate,
  INDONESIAN_MONTHS,
  INDONESIAN_MONTHS_SHORT,
} from "../utils/date";

const TOTAL_SLIDES = 7;
const SLIDE_DURATION_MS = 6500;

const SLIDE_BACKGROUNDS = [
  "#1A2E26", // Intro - Deep Forest
  "#142620", // Arus Kas - Midnight Pine
  "#291F16", // Top 3 - Warm Espresso Amber
  "#172B2C", // Ritme Bulanan - Slate Pine
  "#232920", // Kebiasaan - Moss Slate
  "#1D352B", // Persona - Rich Forest
  "#162921", // Ringkasan - Calm Pine
] as const;

type WrappedRouteProp = RouteProp<RootStackParamList, "Wrapped">;

export function WrappedScreen() {
  const navigation = useNavigation();
  const route = useRoute<WrappedRouteProp>();
  const { width: screenWidth } = useWindowDimensions();

  const initialYear = route.params?.initialYear ?? new Date().getFullYear();

  const [availableYears, setAvailableYears] = useState<number[]>([initialYear]);
  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [stats, setStats] = useState<YearlyWrappedStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [isSharing, setIsSharing] = useState(false);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslate = useRef(new Animated.Value(0)).current;
  const elapsedProgressRef = useRef(0);
  const isMountedRef = useRef(true);
  const posterRef = useRef<ViewShotRef | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    void getAvailableTransactionYears()
      .then((years) => {
        if (!isMountedRef.current || years.length === 0) {
          return;
        }
        setAvailableYears(years);
        if (!years.includes(selectedYear)) {
          setSelectedYear(years[0] ?? initialYear);
        }
      })
      .catch(() => undefined);

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setSlideIndex(0);
    elapsedProgressRef.current = 0;

    void getYearlyWrappedStats(selectedYear)
      .then((data) => {
        if (active) {
          setStats(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error("[Nalra Wrapped] Gagal memuat data:", err);
        if (active) {
          setStats(null);
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [selectedYear]);

  // Animate slide entrance cleanly
  useEffect(() => {
    contentOpacity.setValue(0);
    contentTranslate.setValue(20);
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(contentTranslate, {
        toValue: 0,
        damping: 20,
        stiffness: 180,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start();
  }, [slideIndex, selectedYear, contentOpacity, contentTranslate]);

  const goToNextSlide = useCallback(() => {
    elapsedProgressRef.current = 0;
    setSlideIndex((prev) => (prev < TOTAL_SLIDES - 1 ? prev + 1 : prev));
  }, []);

  const goToPrevSlide = useCallback(() => {
    elapsedProgressRef.current = 0;
    setSlideIndex((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  // Auto-advance progress timer (paused on final summary slide or press-and-hold)
  useEffect(() => {
    if (isLoading || !stats || slideIndex >= TOTAL_SLIDES - 1 || isPaused) {
      progressAnim.stopAnimation((val) => {
        elapsedProgressRef.current = val;
      });
      return;
    }

    const startVal = elapsedProgressRef.current;
    progressAnim.setValue(startVal);
    const remainingMs = Math.max(200, SLIDE_DURATION_MS * (1 - startVal));

    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: remainingMs,
      easing: Easing.linear,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished && isMountedRef.current) {
        elapsedProgressRef.current = 0;
        setSlideIndex((prev) => (prev < TOTAL_SLIDES - 1 ? prev + 1 : prev));
      }
    });

    return () => {
      anim.stop();
    };
  }, [slideIndex, isLoading, stats, isPaused, progressAnim]);

  const handleStagePress = (locationX: number) => {
    if (slideIndex === TOTAL_SLIDES - 1) {
      return;
    }
    if (locationX < screenWidth * 0.3) {
      goToPrevSlide();
    } else {
      goToNextSlide();
    }
  };

  const handleSharePoster = async () => {
    if (!stats || isSharing) {
      return;
    }
    setIsSharing(true);
    try {
      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        throw new Error("Fitur berbagi file tidak tersedia di perangkat ini.");
      }
      if (!posterRef.current) {
        throw new Error("Kartu ringkasan belum siap dirender.");
      }

      // Beri jeda 1 frame agar perubahan toggle nominal ikut ter-render sebelum diambil
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => resolve()),
      );

      const capturedUri = await posterRef.current.capture();

      const fileName = `nalra-wrapped-${stats.year}.png`;
      const destFile = new File(Paths.cache, fileName);
      if (destFile.exists) {
        destFile.delete();
      }

      let shareUri = capturedUri;
      try {
        const sourceFile = new File(capturedUri);
        await sourceFile.copy(destFile);
        shareUri = destFile.uri;
      } catch {
        shareUri = capturedUri;
      }

      await Sharing.shareAsync(shareUri, {
        mimeType: "image/png",
        dialogTitle: `Nalra Wrapped ${stats.year}`,
        UTI: "public.png",
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Gagal membuat gambar kartu Wrapped.";
      showNalraDialog({ title: "Gagal Membagikan", message, tone: "danger" });
    } finally {
      setIsSharing(false);
    }
  };

  const maxMonthlyExpense = useMemo(() => {
    if (!stats) {
      return 1;
    }
    return Math.max(1, ...stats.monthlyPoints.map((m) => m.totalExpense));
  }, [stats]);

  const showMoney = (value: number, showSign = false) =>
    hideAmounts
      ? "Rp •••••"
      : formatIDR(value, showSign ? { showSign: true } : undefined);

  const bgColor = SLIDE_BACKGROUNDS[slideIndex] ?? "#1A2E26";

  const renderSlideContent = () => {
    if (!stats) {
      return (
        <View style={styles.centerState}>
          <Text style={styles.slideHeading}>Data tidak tersedia</Text>
          <Text style={styles.slideBody}>
            Belum ada transaksi tercatat pada tahun {selectedYear}.
          </Text>
        </View>
      );
    }

    switch (slideIndex) {
      case 0:
        return (
          <View style={styles.slideCenter}>
            <View style={styles.logoHalo}>
              <NalraLogo size={64} withBackground={false} />
            </View>
            <View style={styles.eyebrowPill}>
              <CalendarRange size={13} color="#EAB475" strokeWidth={2.2} />
              <Text style={styles.eyebrowText}>Rekap {stats.year}</Text>
            </View>
            <Text style={styles.heroTitle}>
              Nalra{"\n"}Wrapped{" "}
              <Text style={styles.heroYear}>{stats.year}</Text>
            </Text>
            <Text style={styles.heroSubtitle}>
              Sepanjang tahun ini kamu mencatat{" "}
              <Text style={styles.highlightText}>
                {stats.totalTransactions.toLocaleString("id-ID")} transaksi
              </Text>{" "}
              di{" "}
              <Text style={styles.highlightText}>
                {stats.activeDays} hari berbeda
              </Text>
              .
            </Text>
          </View>
        );

      case 1: {
        const totalFlow = Math.max(1, stats.totalIncome + stats.totalExpense);
        const incomePct = Math.round((stats.totalIncome / totalFlow) * 100);
        const isSurplus = stats.netCashflow >= 0;

        return (
          <View style={styles.slideCenter}>
            <Text style={styles.slideEyebrow}>ARUS KAS {stats.year}</Text>
            <Text style={styles.slideHeading}>
              {isSurplus
                ? "Kamu berhasil menyisakan uang!"
                : "Pengeluaran lebih besar dari pemasukan."}
            </Text>

            <View style={styles.cashBox}>
              <View style={styles.cashRow}>
                <View
                  style={[
                    styles.cashIconWrap,
                    { backgroundColor: "rgba(103, 212, 158, 0.16)" },
                  ]}
                >
                  <ArrowDownLeft size={18} color="#67D49E" strokeWidth={2.3} />
                </View>
                <View style={styles.cashMeta}>
                  <Text style={styles.cashLabel}>Total Pemasukan</Text>
                  <Text style={[styles.cashValue, { color: "#67D49E" }]}>
                    {formatIDR(stats.totalIncome)}
                  </Text>
                </View>
              </View>

              <View style={styles.cashDivider} />

              <View style={styles.cashRow}>
                <View
                  style={[
                    styles.cashIconWrap,
                    { backgroundColor: "rgba(240, 147, 134, 0.16)" },
                  ]}
                >
                  <ArrowUpRight size={18} color="#F09386" strokeWidth={2.3} />
                </View>
                <View style={styles.cashMeta}>
                  <Text style={styles.cashLabel}>Total Pengeluaran</Text>
                  <Text style={[styles.cashValue, { color: "#F09386" }]}>
                    {formatIDR(stats.totalExpense)}
                  </Text>
                </View>
              </View>

              <View style={styles.ratioTrack}>
                <View
                  style={[
                    styles.ratioFillIncome,
                    { width: `${Math.max(4, Math.min(incomePct, 96))}%` },
                  ]}
                />
              </View>

              <View style={styles.netRow}>
                <Text style={styles.netLabel}>Selisih Bersih</Text>
                <Text
                  style={[
                    styles.netValue,
                    { color: isSurplus ? "#67D49E" : "#F09386" },
                  ]}
                >
                  {formatIDR(stats.netCashflow, { showSign: true })}
                </Text>
              </View>
            </View>

            {stats.savingRate !== null ? (
              <View style={styles.rateChip}>
                <TrendingUp size={15} color="#EAB475" strokeWidth={2.2} />
                <Text style={styles.rateChipText}>
                  Rasio sisa pemasukan:{" "}
                  <Text style={styles.highlightText}>
                    {stats.savingRate >= 0 ? "+" : ""}
                    {stats.savingRate}%
                  </Text>
                </Text>
              </View>
            ) : null}
          </View>
        );
      }

      case 2:
        return (
          <View style={styles.slideCenter}>
            <Text style={styles.slideEyebrow}>TOP 3 PENGELUARAN</Text>
            <Text style={styles.slideHeading}>
              Ke mana uangmu paling banyak mengalir?
            </Text>

            {stats.topExpenseCategories.length === 0 ? (
              <Text style={styles.slideBody}>
                Belum ada pengeluaran berkategori di tahun {stats.year}.
              </Text>
            ) : (
              <View style={styles.topList}>
                {stats.topExpenseCategories.map((cat, index) => {
                  const isFirst = index === 0;
                  return (
                    <View
                      key={String(cat.categoryId ?? "none")}
                      style={[
                        styles.topCard,
                        isFirst && styles.topCardChampion,
                      ]}
                    >
                      <View
                        style={[
                          styles.rankBadge,
                          isFirst && styles.rankBadgeChampion,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rankText,
                            isFirst && styles.rankTextChampion,
                          ]}
                        >
                          #{index + 1}
                        </Text>
                      </View>
                      <View style={styles.topIconWrap}>
                        <CategoryIcon
                          name={cat.categoryIcon}
                          size={20}
                          color={isFirst ? "#EAB475" : "#F8F5EE"}
                        />
                      </View>
                      <View style={styles.topMeta}>
                        <Text style={styles.topCatName} numberOfLines={1}>
                          {cat.categoryName}
                        </Text>
                        <Text style={styles.topCatSub}>
                          {cat.transactionCount} transaksi •{" "}
                          {cat.percentage.toFixed(1).replace(".", ",")}%
                        </Text>
                      </View>
                      <Text style={styles.topAmount}>
                        {formatIDR(cat.totalAmount)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        );

      case 3:
        return (
          <View style={styles.slideCenter}>
            <Text style={styles.slideEyebrow}>RITME BULANAN</Text>
            <Text style={styles.slideHeading}>
              {stats.mostExpensiveMonth
                ? `${INDONESIAN_MONTHS[stats.mostExpensiveMonth.monthIndex]} jadi bulan paling sibuk buat dompetmu.`
                : "Belum ada tren bulanan."}
            </Text>

            <View style={styles.barCard}>
              <View style={styles.barsRow}>
                {stats.monthlyPoints.map((point) => {
                  const ratio = point.totalExpense / maxMonthlyExpense;
                  const barHeight =
                    point.totalExpense > 0
                      ? Math.max(10, Math.round(ratio * 130))
                      : 4;
                  const isPeak =
                    stats.mostExpensiveMonth?.monthStr === point.monthStr;
                  const isLow =
                    stats.cheapestActiveMonth?.monthStr === point.monthStr;

                  return (
                    <View key={point.monthStr} style={styles.barCol}>
                      <View style={styles.barSlot}>
                        <View
                          style={[
                            styles.bar,
                            {
                              height: barHeight,
                              backgroundColor: isPeak
                                ? "#EAB475"
                                : isLow
                                  ? "#67D49E"
                                  : point.totalExpense > 0
                                    ? "rgba(248, 245, 238, 0.35)"
                                    : "rgba(248, 245, 238, 0.1)",
                            },
                          ]}
                        />
                      </View>
                      <Text
                        style={[
                          styles.barLabel,
                          (isPeak || isLow) && styles.barLabelActive,
                        ]}
                      >
                        {(
                          INDONESIAN_MONTHS_SHORT[point.monthIndex] ?? ""
                        ).slice(0, 1)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>

            <View style={styles.monthHighlightRow}>
              {stats.mostExpensiveMonth ? (
                <View style={styles.monthMiniCard}>
                  <Text style={[styles.monthMiniLabel, { color: "#EAB475" }]}>
                    Paling Boros
                  </Text>
                  <Text style={styles.monthMiniTitle}>
                    {INDONESIAN_MONTHS[stats.mostExpensiveMonth.monthIndex]}
                  </Text>
                  <Text style={styles.monthMiniValue}>
                    {formatIDR(stats.mostExpensiveMonth.totalExpense)}
                  </Text>
                </View>
              ) : null}

              {stats.cheapestActiveMonth ? (
                <View style={styles.monthMiniCard}>
                  <Text style={[styles.monthMiniLabel, { color: "#67D49E" }]}>
                    Paling Hemat
                  </Text>
                  <Text style={styles.monthMiniTitle}>
                    {INDONESIAN_MONTHS[stats.cheapestActiveMonth.monthIndex]}
                  </Text>
                  <Text style={styles.monthMiniValue}>
                    {formatIDR(stats.cheapestActiveMonth.totalExpense)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        );

      case 4:
        return (
          <View style={styles.slideCenter}>
            <Text style={styles.slideEyebrow}>KEBIASAAN UNIK</Text>
            <Text style={styles.slideHeading}>
              Catatan & pola tahun {stats.year}.
            </Text>

            <View style={styles.habitStack}>
              {stats.busiestWeekday ? (
                <View style={styles.habitCard}>
                  <View style={styles.habitIconWrap}>
                    <Flame size={20} color="#EAB475" strokeWidth={2.2} />
                  </View>
                  <View style={styles.habitContent}>
                    <Text style={styles.habitLabel}>
                      Hari paling sering belanja
                    </Text>
                    <Text style={styles.habitTitle}>
                      Hari {stats.busiestWeekday.dayName}
                    </Text>
                    <Text style={styles.habitSub}>
                      {stats.busiestWeekday.txCount} transaksi •{" "}
                      {formatIDR(stats.busiestWeekday.totalExpense)}
                    </Text>
                  </View>
                </View>
              ) : null}

              {stats.biggestExpense ? (
                <View style={styles.habitCard}>
                  <View
                    style={[
                      styles.habitIconWrap,
                      { backgroundColor: "rgba(240, 147, 134, 0.16)" },
                    ]}
                  >
                    <Trophy size={20} color="#F09386" strokeWidth={2.2} />
                  </View>
                  <View style={styles.habitContent}>
                    <Text style={styles.habitLabel}>Pengeluaran terbesar</Text>
                    <Text style={styles.habitTitle} numberOfLines={1}>
                      {stats.biggestExpense.title}
                    </Text>
                    <Text style={styles.habitSub}>
                      {formatIDR(stats.biggestExpense.amount)} •{" "}
                      {formatFullDate(stats.biggestExpense.dateStr)}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.habitCard}>
                <View
                  style={[
                    styles.habitIconWrap,
                    { backgroundColor: "rgba(103, 212, 158, 0.16)" },
                  ]}
                >
                  <CalendarDays size={20} color="#67D49E" strokeWidth={2.2} />
                </View>
                <View style={styles.habitContent}>
                  <Text style={styles.habitLabel}>Konsistensi mencatat</Text>
                  <Text style={styles.habitTitle}>
                    {stats.activeDays} hari aktif
                  </Text>
                  <Text style={styles.habitSub}>
                    Total {stats.totalTransactions.toLocaleString("id-ID")}{" "}
                    catatan sepanjang {stats.year}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        );

      case 5: {
        const PersonaIcon =
          stats.personaBadge === "Surplus Kuat"
            ? ShieldCheck
            : stats.personaBadge === "Paling Konsisten"
              ? CalendarCheck
              : stats.personaBadge === "Arus Sehat"
                ? Scale
                : stats.personaBadge === "Tahun Berani"
                  ? Wallet
                  : Compass;

        return (
          <View style={styles.slideCenter}>
            <View style={styles.personaIconRing}>
              <PersonaIcon size={32} color="#EAB475" strokeWidth={2} />
            </View>
            <View style={styles.eyebrowPill}>
              <Text style={styles.eyebrowText}>{stats.personaBadge}</Text>
            </View>
            <Text style={styles.personaSubLabel}>
              Gaya Keuanganmu {stats.year}
            </Text>
            <Text style={styles.personaTitle}>{stats.personaTitle}</Text>
            <Text style={styles.heroSubtitle}>{stats.personaDescription}</Text>
          </View>
        );
      }

      case 6:
      default:
        return (
          <ScrollView
            style={styles.summaryScroll}
            contentContainerStyle={styles.summaryScrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.posterCard}>
              <View style={styles.posterTop}>
                <Text style={styles.posterBrand}>nalra wrapped</Text>
                <View style={styles.posterYearPill}>
                  <Text style={styles.posterYearText}>{stats.year}</Text>
                </View>
              </View>

              <Text style={styles.posterBadge}>{stats.personaBadge}</Text>
              <Text style={styles.posterPersona}>{stats.personaTitle}</Text>

              <View style={styles.posterGrid}>
                <View style={styles.posterBox}>
                  <Text style={styles.posterLabel}>Pemasukan</Text>
                  <Text style={[styles.posterValue, { color: "#67D49E" }]}>
                    {showMoney(stats.totalIncome)}
                  </Text>
                </View>
                <View style={styles.posterBox}>
                  <Text style={styles.posterLabel}>Pengeluaran</Text>
                  <Text style={[styles.posterValue, { color: "#F09386" }]}>
                    {showMoney(stats.totalExpense)}
                  </Text>
                </View>
              </View>

              <View style={styles.posterGrid}>
                <View style={styles.posterBox}>
                  <Text style={styles.posterLabel}>Rasio Sisa</Text>
                  <Text style={[styles.posterValue, { color: "#EAB475" }]}>
                    {stats.savingRate === null
                      ? "—"
                      : `${stats.savingRate >= 0 ? "+" : ""}${stats.savingRate}%`}
                  </Text>
                </View>
                <View style={styles.posterBox}>
                  <Text style={styles.posterLabel}>Hari Aktif</Text>
                  <Text style={styles.posterValue}>
                    {stats.activeDays} hari
                  </Text>
                </View>
              </View>

              {stats.topExpenseCategories.length > 0 ? (
                <View style={styles.posterCatSection}>
                  <Text style={styles.posterCatHeading}>Top 3 Kategori</Text>
                  {stats.topExpenseCategories.map((cat, idx) => (
                    <View
                      key={String(cat.categoryId ?? "none")}
                      style={styles.posterCatRow}
                    >
                      <Text style={styles.posterCatRank}>#{idx + 1}</Text>
                      <Text style={styles.posterCatName} numberOfLines={1}>
                        {cat.categoryName}
                      </Text>
                      <Text style={styles.posterCatMeta}>
                        {cat.percentage.toFixed(0)}%
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <Text style={styles.posterFooter}>Sadar arah setiap rupiah</Text>
            </View>

            <Pressable
              onPress={() => setHideAmounts((prev) => !prev)}
              style={({ pressed }) => [
                styles.privacyBtn,
                pressed && styles.btnPressed,
              ]}
            >
              {hideAmounts ? (
                <Eye size={16} color="#EAB475" strokeWidth={2.2} />
              ) : (
                <EyeOff size={16} color="#F8F5EE" strokeWidth={2.2} />
              )}
              <Text style={styles.privacyBtnText}>
                {hideAmounts ? "Tampilkan Nominal" : "Sembunyikan Nominal"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleSharePoster()}
              disabled={isSharing}
              style={({ pressed }) => [
                styles.shareBtn,
                pressed && styles.btnPressed,
              ]}
            >
              {isSharing ? (
                <ActivityIndicator size="small" color="#1B3028" />
              ) : (
                <Share2 size={18} color="#1B3028" strokeWidth={2.4} />
              )}
              <Text style={styles.shareBtnText}>
                {isSharing ? "Menyiapkan Gambar..." : "Bagikan"}
              </Text>
            </Pressable>
          </ScrollView>
        );
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: bgColor }]}>
      {stats ? (
        <View pointerEvents="none" style={styles.hiddenPoster}>
          <ViewShot
            ref={posterRef}
            options={{
              format: "png",
              quality: 1,
              result: "tmpfile",
              width: 1080,
              height: 1920,
              fileName: `nalra-wrapped-${stats.year}`,
            }}
          >
            <WrappedStoryPoster stats={stats} hideAmounts={hideAmounts} />
          </ViewShot>
        </View>
      ) : null}

      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: bgColor }]}
        edges={["top", "bottom"]}
      >
        <StatusBar barStyle="light-content" />

        {/* Progress bars */}
        <View style={styles.progressRow}>
          {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
            const isPast = idx < slideIndex;
            const isCurrent = idx === slideIndex;
            const fillWidth = isPast
              ? "100%"
              : isCurrent
                ? slideIndex === TOTAL_SLIDES - 1
                  ? "100%"
                  : progressAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ["0%", "100%"],
                    })
                : "0%";

            return (
              <View key={idx} style={styles.progressTrack}>
                <Animated.View
                  style={[styles.progressFill, { width: fillWidth }]}
                />
              </View>
            );
          })}
        </View>

        {/* Top controls */}
        <View style={styles.topBar}>
          <View style={styles.yearRow}>
            {availableYears.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.yearScroll}
              >
                {availableYears.map((yr) => {
                  const active = yr === selectedYear;
                  return (
                    <Pressable
                      key={yr}
                      onPress={() => setSelectedYear(yr)}
                      style={[styles.yearPill, active && styles.yearPillActive]}
                    >
                      <Text
                        style={[
                          styles.yearPillText,
                          active && styles.yearPillTextActive,
                        ]}
                      >
                        {yr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.singleYearLabel}>nalra • {selectedYear}</Text>
            )}
          </View>

          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.closeBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Tutup Nalra Wrapped"
          >
            <X size={20} color="#F8F5EE" strokeWidth={2.2} />
          </Pressable>
        </View>

        {/* Story stage */}
        <Pressable
          style={styles.stage}
          onPress={(e) => handleStagePress(e.nativeEvent.locationX)}
          onPressIn={() => setIsPaused(true)}
          onPressOut={() => setIsPaused(false)}
          delayLongPress={180}
        >
          {isLoading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color="#EAB475" />
              <Text style={styles.loadingText}>
                Menyiapkan Wrapped {selectedYear}...
              </Text>
            </View>
          ) : (
            <Animated.View
              style={[
                styles.animatedStage,
                {
                  opacity: contentOpacity,
                  transform: [{ translateY: contentTranslate }],
                },
              ]}
            >
              {renderSlideContent()}
            </Animated.View>
          )}
        </Pressable>

        {/* Bottom navigation controls */}
        <View style={styles.bottomBar}>
          <Pressable
            onPress={goToPrevSlide}
            disabled={slideIndex === 0}
            style={[styles.navBtn, slideIndex === 0 && styles.navBtnDisabled]}
            hitSlop={8}
          >
            <ChevronLeft size={20} color="#F8F5EE" strokeWidth={2.2} />
          </Pressable>

          <Text style={styles.slideCounter}>
            {slideIndex + 1} / {TOTAL_SLIDES}
          </Text>

          {slideIndex < TOTAL_SLIDES - 1 ? (
            <Pressable
              onPress={goToNextSlide}
              style={styles.navBtn}
              hitSlop={8}
            >
              <ChevronRight size={20} color="#F8F5EE" strokeWidth={2.2} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => navigation.goBack()}
              style={styles.doneBtn}
            >
              <Text style={styles.doneBtnText}>Selesai</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  hiddenPoster: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: -1,
  },
  safeArea: {
    flex: 1,
  },
  progressRow: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  progressTrack: {
    flex: 1,
    height: 3,
    borderRadius: radius.pill,
    backgroundColor: "rgba(248, 245, 238, 0.2)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: "#EAB475",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    gap: spacing.md,
  },
  yearRow: {
    flex: 1,
  },
  yearScroll: {
    gap: spacing.xs + 2,
  },
  yearPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: "rgba(248, 245, 238, 0.1)",
  },
  yearPillActive: {
    backgroundColor: "#EAB475",
  },
  yearPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(248, 245, 238, 0.85)",
    fontVariant: ["tabular-nums"],
  },
  yearPillTextActive: {
    color: "#1B3028",
  },
  singleYearLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "rgba(248, 245, 238, 0.8)",
    letterSpacing: 0.4,
    fontVariant: ["tabular-nums"],
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(248, 245, 238, 0.12)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  stage: {
    flex: 1,
    paddingHorizontal: spacing.xl,
  },
  animatedStage: {
    flex: 1,
    justifyContent: "center",
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
  },
  loadingText: {
    fontSize: 14,
    color: "rgba(248, 245, 238, 0.78)",
  },
  slideCenter: {
    width: "100%",
    alignItems: "center",
  },
  logoHalo: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: "rgba(234, 180, 117, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(234, 180, 117, 0.28)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  eyebrowPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(234, 180, 117, 0.16)",
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: spacing.md,
  },
  eyebrowText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#EAB475",
    letterSpacing: 0.4,
  },
  heroTitle: {
    fontSize: 42,
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
    lineHeight: 48,
    marginBottom: spacing.md,
  },
  heroYear: {
    color: "#EAB475",
    fontVariant: ["tabular-nums"],
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 23,
    color: "rgba(248, 245, 238, 0.8)",
    textAlign: "center",
    maxWidth: 320,
  },
  highlightText: {
    fontWeight: "700",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  slideEyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    color: "#EAB475",
    marginBottom: spacing.sm,
  },
  slideHeading: {
    fontSize: 25,
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
    lineHeight: 32,
    marginBottom: spacing.xl,
  },
  slideBody: {
    fontSize: 14,
    color: "rgba(248, 245, 238, 0.75)",
    textAlign: "center",
    lineHeight: 20,
  },
  cashBox: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.1)",
    padding: spacing.lg,
  },
  cashRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  cashIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cashMeta: {
    flex: 1,
  },
  cashLabel: {
    fontSize: 12,
    color: "rgba(248, 245, 238, 0.7)",
    marginBottom: 2,
  },
  cashValue: {
    fontSize: 20,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  cashDivider: {
    height: 1,
    backgroundColor: "rgba(248, 245, 238, 0.1)",
    marginVertical: spacing.md,
  },
  ratioTrack: {
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: "rgba(240, 147, 134, 0.45)",
    overflow: "hidden",
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  ratioFillIncome: {
    height: "100%",
    backgroundColor: "#67D49E",
    borderRadius: radius.pill,
  },
  netRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  netLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(248, 245, 238, 0.75)",
  },
  netValue: {
    fontSize: 16,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
  },
  rateChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: "rgba(234, 180, 117, 0.14)",
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    marginTop: spacing.lg,
  },
  rateChipText: {
    fontSize: 13,
    color: "rgba(248, 245, 238, 0.85)",
  },
  topList: {
    width: "100%",
    gap: spacing.md,
  },
  topCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.08)",
  },
  topCardChampion: {
    backgroundColor: "rgba(234, 180, 117, 0.14)",
    borderColor: "rgba(234, 180, 117, 0.45)",
    paddingVertical: spacing.lg,
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(248, 245, 238, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  rankBadgeChampion: {
    backgroundColor: "#EAB475",
  },
  rankText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#F8F5EE",
    fontVariant: ["tabular-nums"],
  },
  rankTextChampion: {
    color: "#1B3028",
  },
  topIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(0, 0, 0, 0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  topMeta: {
    flex: 1,
  },
  topCatName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  topCatSub: {
    fontSize: 12,
    color: "rgba(248, 245, 238, 0.68)",
    marginTop: 2,
    fontVariant: ["tabular-nums"],
  },
  topAmount: {
    fontSize: 13,
    fontWeight: "700",
    color: "#F8F5EE",
    fontVariant: ["tabular-nums"],
  },
  barCard: {
    width: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 20,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.08)",
    marginBottom: spacing.lg,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 158,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  barSlot: {
    height: 134,
    justifyContent: "flex-end",
    alignItems: "center",
    width: "100%",
  },
  bar: {
    width: "62%",
    borderRadius: 5,
  },
  barLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(248, 245, 238, 0.55)",
  },
  barLabelActive: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  monthHighlightRow: {
    flexDirection: "row",
    gap: spacing.sm + 2,
    width: "100%",
  },
  monthMiniCard: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 16,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.08)",
  },
  monthMiniLabel: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 4,
  },
  monthMiniTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  monthMiniValue: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(248, 245, 238, 0.8)",
    fontVariant: ["tabular-nums"],
  },
  habitStack: {
    width: "100%",
    gap: spacing.md,
  },
  habitCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 18,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.08)",
  },
  habitIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "rgba(234, 180, 117, 0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  habitContent: {
    flex: 1,
  },
  habitLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(248, 245, 238, 0.65)",
    marginBottom: 2,
  },
  habitTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  habitSub: {
    fontSize: 12,
    color: "rgba(248, 245, 238, 0.78)",
    fontVariant: ["tabular-nums"],
  },
  personaIconRing: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: "rgba(234, 180, 117, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(234, 180, 117, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.lg,
  },
  personaSubLabel: {
    fontSize: 13,
    color: "rgba(248, 245, 238, 0.7)",
    marginBottom: spacing.xs,
  },
  personaTitle: {
    fontSize: 34,
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: spacing.md,
  },
  summaryScroll: {
    width: "100%",
  },
  summaryScrollContent: {
    paddingVertical: spacing.md,
    gap: spacing.sm + 2,
  },
  posterCard: {
    backgroundColor: "#233B32",
    borderRadius: 22,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(234, 180, 117, 0.35)",
  },
  posterTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.md,
  },
  posterBrand: {
    fontSize: 16,
    fontWeight: "800",
    color: "#F8F5EE",
  },
  posterYearPill: {
    backgroundColor: "#EAB475",
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  posterYearText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#1B3028",
    fontVariant: ["tabular-nums"],
  },
  posterBadge: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: "#EAB475",
    marginBottom: 2,
  },
  posterPersona: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: spacing.md,
  },
  posterGrid: {
    flexDirection: "row",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  posterBox: {
    flex: 1,
    backgroundColor: "rgba(16, 29, 24, 0.55)",
    borderRadius: 12,
    padding: spacing.sm + 2,
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.08)",
  },
  posterLabel: {
    fontSize: 10,
    color: "rgba(248, 245, 238, 0.65)",
    marginBottom: 3,
  },
  posterValue: {
    fontSize: 14,
    fontWeight: "800",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
  posterCatSection: {
    marginTop: spacing.xs,
    gap: 6,
  },
  posterCatHeading: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    color: "rgba(248, 245, 238, 0.6)",
    marginBottom: 2,
  },
  posterCatRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(16, 29, 24, 0.45)",
    borderRadius: 10,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 8,
    gap: spacing.sm,
  },
  posterCatRank: {
    fontSize: 11,
    fontWeight: "800",
    color: "#EAB475",
    width: 22,
    fontVariant: ["tabular-nums"],
  },
  posterCatName: {
    flex: 1,
    fontSize: 12,
    fontWeight: "600",
    color: "#F8F5EE",
  },
  posterCatMeta: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(248, 245, 238, 0.85)",
    fontVariant: ["tabular-nums"],
  },
  posterFooter: {
    marginTop: spacing.md,
    paddingTop: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: "rgba(248, 245, 238, 0.12)",
    fontSize: 11,
    textAlign: "center",
    color: "rgba(248, 245, 238, 0.6)",
  },
  privacyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 11,
    borderRadius: radius.button,
    backgroundColor: "rgba(248, 245, 238, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(248, 245, 238, 0.15)",
  },
  privacyBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#F8F5EE",
  },
  shareBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 14,
    borderRadius: radius.button,
    backgroundColor: "#EAB475",
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1B3028",
  },
  btnPressed: {
    opacity: 0.8,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  navBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(248, 245, 238, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  slideCounter: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(248, 245, 238, 0.68)",
    fontVariant: ["tabular-nums"],
  },
  doneBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: "rgba(248, 245, 238, 0.16)",
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
