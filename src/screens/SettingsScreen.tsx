import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import {
  Bell,
  CalendarRange,
  ChevronRight,
  Clock,
  Compass,
  Database,
  DownloadCloud,
  FileSpreadsheet,
  FileUp,
  FolderSync,
  HardDriveDownload,
  Layers,
  PackageCheck,
  ShieldCheck,
  SunMoon,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import appConfig from '../../app.json';
import { BottomSheetModal } from '../components/BottomSheetModal';
import { ImportResultModal } from '../components/ImportResultModal';
import { NalraLogo } from '../components/NalraLogo';
import { NalraRestoreModal } from '../components/NalraRestoreModal';
import { ReminderTimeModal } from '../components/ReminderTimeModal';
import { UpdateModal } from '../components/UpdateModal';
import {
  exportDatabaseBackup,
  exportNalraBackup,
  exportTransactionsCsv,
  inspectNalraBackupFile,
  restoreNalraBackup,
  type PreparedNalraBackup,
} from '../database/backupService';
import { importMmbakFile } from '../database/mmbakImporter';
import { importMoneyPlusFile } from '../database/moneyPlusImporter';
import { setDismissedUpdateVersion } from '../database/queries';
import type { RootStackParamList } from '../navigation/types';
import {
  formatReminderTime,
  requestReminderPermission,
  syncDailyReminder,
} from '../services/reminderService';
import {
  checkForAppUpdate,
  type AppReleaseInfo,
} from '../services/updateService';
import { showNalraDialog } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type {
  MmbakImportSummary,
  NalraRestoreMode,
  NalraRestoreSummary,
  ThemeMode,
} from '../types/finance';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const APP_VERSION = appConfig.expo?.version ?? '1.0.0';

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'Ikuti Sistem' },
  { value: 'light', label: 'Terang' },
  { value: 'dark', label: 'Gelap' },
];

export function SettingsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const transactions = useFinanceStore((s) => s.transactions);
  const themeMode = useFinanceStore((s) => s.themeMode);
  const setThemeMode = useFinanceStore((s) => s.setThemeMode);
  const dailyReminder = useFinanceStore((s) => s.dailyReminder);
  const setDailyReminder = useFinanceStore((s) => s.setDailyReminder);
  const refreshAll = useFinanceStore((s) => s.refreshAll);
  const resetAllData = useFinanceStore((s) => s.resetAllData);

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<MmbakImportSummary | null>(
    null
  );
  const [nalraRestoreSummary, setNalraRestoreSummary] =
    useState<NalraRestoreSummary | null>(null);
  const [importSourceLabel, setImportSourceLabel] = useState<string | undefined>(
    undefined
  );
  const [isResultOpen, setIsResultOpen] = useState(false);
  const [preparedBackup, setPreparedBackup] =
    useState<PreparedNalraBackup | null>(null);
  const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [availableRelease, setAvailableRelease] =
    useState<AppReleaseInfo | null>(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isReminderModalOpen, setIsReminderModalOpen] = useState(false);

  const handleToggleReminder = async (nextEnabled: boolean) => {
    if (nextEnabled) {
      try {
        const granted = await requestReminderPermission();
        if (!granted) {
          showNalraDialog({
            title: 'Izin Notifikasi Diperlukan',
            message:
              'Aktifkan izin notifikasi untuk Nalra di Pengaturan HP agar pengingat harian bisa muncul.',
            tone: 'warning',
          });
          return;
        }
      } catch (error) {
        const message =
          error instanceof Error && error.message.trim()
            ? error.message
            : 'Tidak dapat meminta izin notifikasi di perangkat ini. Pastikan memakai APK Nalra terbaru.';
        showNalraDialog({
          title: 'Notifikasi Tidak Tersedia',
          message,
          tone: 'warning',
        });
        return;
      }
    }

    await setDailyReminder({
      ...dailyReminder,
      enabled: nextEnabled,
    });
  };

  const handleSaveReminderTime = (hour: number, minute: number) => {
    setIsReminderModalOpen(false);
    void setDailyReminder({
      ...dailyReminder,
      hour,
      minute,
    });
  };

  const isBusy = busyMessage !== null;

  const handleCheckUpdate = async () => {
    if (isCheckingUpdate || isBusy) {
      return;
    }

    setIsCheckingUpdate(true);
    try {
      const outcome = await checkForAppUpdate();
      if (outcome.status === 'available') {
        setAvailableRelease(outcome.release);
        setIsUpdateModalOpen(true);
      } else if (outcome.status === 'up_to_date') {
        showNalraDialog({
          title: 'Aplikasi Sudah Terbaru',
          message: `Nalra versi v${outcome.currentVersion} adalah versi paling baru yang tersedia saat ini.`,
          tone: 'success',
        });
      } else {
        showNalraDialog({
          title: 'Belum Ada Rilis Baru',
          message: `Belum ada rilis APK baru di GitHub. Saat ini Anda memakai Nalra v${outcome.currentVersion}.`,
          tone: 'info',
        });
      }
    } catch {
      showNalraDialog({
        title: 'Tidak Dapat Memeriksa',
        message:
          'Gagal terhubung ke server GitHub. Pastikan ponsel terhubung ke internet lalu coba lagi.',
        tone: 'warning',
      });
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleImportMmbak = async () => {
    if (isBusy) {
      return;
    }

    try {
      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: Platform.OS === 'ios',
        multiple: false,
      });

      if (pickerResult.canceled || pickerResult.assets.length === 0) {
        return;
      }

      const selectedAsset = pickerResult.assets[0];
      setBusyMessage('Membaca dan memigrasi data dari file .mmbak...');

      const summary = await importMmbakFile(selectedAsset.uri);
      await refreshAll();
      void syncDailyReminder();

      setNalraRestoreSummary(null);
      setImportSourceLabel('Realbyte (.mmbak)');
      setImportSummary(summary);
      setIsResultOpen(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengimpor file backup Realbyte (.mmbak).';
      showNalraDialog({ title: 'Impor Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleImportMoneyPlus = async () => {
    if (isBusy) {
      return;
    }

    try {
      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: Platform.OS === 'ios',
        multiple: false,
      });

      if (pickerResult.canceled || pickerResult.assets.length === 0) {
        return;
      }

      const selectedAsset = pickerResult.assets[0];
      setBusyMessage(
        'Membaca dan memigrasi data dari file .MoneyPlusPack...'
      );

      const summary = await importMoneyPlusFile(selectedAsset.uri);
      await refreshAll();
      void syncDailyReminder();

      setNalraRestoreSummary(null);
      setImportSourceLabel('Money+ (.MoneyPlusPack)');
      setImportSummary(summary);
      setIsResultOpen(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengimpor file backup Money+ (.MoneyPlusPack).';
      showNalraDialog({ title: 'Impor Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportNalra = async () => {
    if (isBusy) {
      return;
    }

    setBusyMessage(
      'Mengemas cadangan lengkap Nalra (.nalra) beserta foto bukti nota...'
    );
    try {
      await exportNalraBackup();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal membuat paket cadangan Nalra.';
      showNalraDialog({ title: 'Ekspor Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handlePickNalraBackup = async () => {
    if (isBusy) {
      return;
    }

    try {
      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: Platform.OS === 'ios',
        multiple: false,
      });

      if (pickerResult.canceled || pickerResult.assets.length === 0) {
        return;
      }

      const selectedAsset = pickerResult.assets[0];
      setBusyMessage('Memeriksa isi file cadangan Nalra...');

      const prepared = await inspectNalraBackupFile(selectedAsset.uri);
      setPreparedBackup(prepared);
      setIsRestoreModalOpen(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal membaca file cadangan Nalra.';
      showNalraDialog({
        title: 'Cadangan Tidak Valid',
        message,
        tone: 'warning',
      });
    } finally {
      setBusyMessage(null);
    }
  };

  const executeRestore = async (
    targetBackup: PreparedNalraBackup,
    mode: NalraRestoreMode
  ) => {
    setIsRestoreModalOpen(false);
    setBusyMessage(
      mode === 'replace'
        ? 'Memulihkan seluruh data dan foto nota ke perangkat ini...'
        : 'Menggabungkan catatan baru tanpa duplikasi...'
    );
    try {
      const summary = await restoreNalraBackup(targetBackup, mode);
      await refreshAll();
      void syncDailyReminder();
      setPreparedBackup(null);
      setImportSummary(null);
      setNalraRestoreSummary(summary);
      setIsResultOpen(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal memulihkan file cadangan Nalra.';
      showNalraDialog({ title: 'Pemulihan Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleSelectRestoreMode = (mode: NalraRestoreMode) => {
    if (!preparedBackup) {
      return;
    }
    const currentBackup = preparedBackup;
    if (mode === 'replace' && (accounts.length > 0 || transactions.length > 0)) {
      showNalraDialog({
        title: 'Ganti Semua Data Saat Ini?',
        message:
          'Seluruh aset, kategori, dan catatan transaksi yang ada di HP ini akan diganti dengan isi file cadangan.',
        tone: 'danger',
        buttons: [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Ya, Ganti Semua',
            style: 'destructive',
            onPress: () => {
              void executeRestore(currentBackup, 'replace');
            },
          },
        ],
      });
      return;
    }

    void executeRestore(currentBackup, mode);
  };

  const handleExportDb = async () => {
    if (isBusy) {
      return;
    }

    setBusyMessage('Menyiapkan cadangan database (.db)...');
    try {
      await exportDatabaseBackup();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengekspor cadangan database.';
      showNalraDialog({ title: 'Ekspor Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportCsv = async () => {
    if (isBusy) {
      return;
    }

    setBusyMessage('Menyusun laporan transaksi (.csv)...');
    try {
      await exportTransactionsCsv();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengekspor laporan CSV.';
      showNalraDialog({ title: 'Ekspor Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const executeReset = async () => {
    setBusyMessage('Menghapus seluruh data dan menyiapkan ulang aplikasi...');
    try {
      await resetAllData();
      showNalraDialog({
        title: 'Reset Selesai',
        message:
          'Seluruh data transaksi dan aset telah dihapus. Grup aset & kategori dasar telah disiapkan ulang.',
        tone: 'success',
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal mereset database lokal.';
      showNalraDialog({ title: 'Reset Gagal', message, tone: 'danger' });
    } finally {
      setBusyMessage(null);
    }
  };

  const handleResetData = () => {
    if (isBusy) {
      return;
    }

    showNalraDialog({
      title: 'Reset Semua Data?',
      message:
        'Seluruh catatan transaksi, aset, anggaran, dan hasil impor akan dihapus permanen dari perangkat ini.',
      tone: 'warning',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Lanjutkan',
          style: 'destructive',
          onPress: () => {
            showNalraDialog({
              title: 'Konfirmasi Terakhir',
              message:
                'Tindakan ini tidak dapat dibatalkan. Pastikan Anda telah mengekspor cadangan (.nalra atau .db) jika masih diperlukan. Hapus seluruh data sekarang?',
              tone: 'danger',
              buttons: [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Ya, Hapus Semua',
                  style: 'destructive',
                  onPress: () => {
                    void executeReset();
                  },
                },
              ],
            });
          },
        },
      ],
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerBrandRow}>
          <NalraLogo size={28} withBackground={false} />
          <View>
            <Text style={styles.headerTitle}>Pengaturan</Text>
            <Text style={styles.headerSubtitle}>
              Cadangan mandiri, migrasi & manajemen data lokal
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.sectionTitle}>Kustomisasi</Text>
        <View style={styles.card}>
          <View style={[styles.themeBlock, styles.rowBorder]}>
            <View style={styles.themeHeaderRow}>
              <View style={styles.iconBadge}>
                <SunMoon
                  size={20}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Tema Tampilan</Text>
                <Text style={styles.actionSubtitle}>
                  Otomatis mengikuti tema HP atau atur terang/gelap secara manual.
                </Text>
              </View>
            </View>
            <View style={styles.themeSegmented}>
              {THEME_OPTIONS.map((opt) => {
                const active = themeMode === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => void setThemeMode(opt.value)}
                    style={[
                      styles.themeSegmentItem,
                      active && styles.themeSegmentItemActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.themeSegmentText,
                        active && styles.themeSegmentTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.reminderBlock, styles.rowBorder]}>
            <View style={styles.reminderTopRow}>
              <View style={styles.iconBadge}>
                <Bell
                  size={20}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </View>
              <View style={styles.actionContent}>
                <Text style={styles.actionTitle}>Pengingat Catat Harian</Text>
                <Text style={styles.actionSubtitle}>
                  {dailyReminder.enabled
                    ? `Aktif • Ingatkan jam ${formatReminderTime(dailyReminder.hour, dailyReminder.minute)} jika belum mencatat hari ini.`
                    : 'Mati • Nyalakan agar diingatkan mencatat keuangan tiap hari.'}
                </Text>
              </View>
              <Switch
                value={dailyReminder.enabled}
                onValueChange={(val) => void handleToggleReminder(val)}
                trackColor={{
                  false: theme.border.default,
                  true: theme.brand.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>

            <Pressable
              onPress={() => setIsReminderModalOpen(true)}
              style={({ pressed }) => [
                styles.reminderTimeBtn,
                pressed && styles.actionRowPressed,
              ]}
            >
              <Clock
                size={15}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
              <Text style={styles.reminderTimeLabel}>Jam Pengingat</Text>
              <Text style={styles.reminderTimeValue}>
                {formatReminderTime(dailyReminder.hour, dailyReminder.minute)}
              </Text>
              <ChevronRight
                size={16}
                color={theme.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Categories')}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <Tag
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Kelola Kategori & Ikon</Text>
              <Text style={styles.actionSubtitle}>
                Tambah, ubah nama, hapus kategori pengeluaran/pemasukan, dan pilih ikon yang Anda sukai.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('AccountGroups')}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <Layers
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Kelola Jenis Aset</Text>
              <Text style={styles.actionSubtitle}>
                Tambah atau ubah pengelompokan dompet seperti Tunai, Bank, E-Wallet, Tabungan, atau Utang.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('Wrapped')}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <CalendarRange
                size={20}
                color={theme.brand.accent}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Nalra Wrapped (Kilas Balik)</Text>
              <Text style={styles.actionSubtitle}>
                Putar ulang ringkasan tahunan keuanganmu lengkap dengan kartu siap bagikan.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Cadangan & Ekspor</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => void handleExportNalra()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <PackageCheck
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                Buat Cadangan Lengkap (.nalra)
              </Text>
              <Text style={styles.actionSubtitle}>
                Simpan seluruh aset, kategori, transaksi, dan foto nota ke 1 file siap pindah HP atau gabung data.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handlePickNalraBackup()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FolderSync
                size={20}
                color={theme.brand.accent}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                Pulihkan / Gabung Cadangan Nalra
              </Text>
              <Text style={styles.actionSubtitle}>
                Impor file .nalra atau .db untuk pindah HP (ganti semua) atau sinkronkan catatan antar-perangkat tanpa duplikat.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleExportDb()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <HardDriveDownload
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Simpan Database Mentah (.db)</Text>
              <Text style={styles.actionSubtitle}>
                Salin file database SQLite untuk cadangan cepat atau arsip pribadi Anda.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleExportCsv()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FileSpreadsheet
                size={20}
                color={theme.semantic.income}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Ekspor ke Excel / CSV</Text>
              <Text style={styles.actionSubtitle}>
                Unduh seluruh riwayat transaksi dalam format tabel yang siap dibuka di Excel atau Google Sheets.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Migrasi Data</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => void handleImportMmbak()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FileUp
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                Impor dari Money Manager (.mmbak)
              </Text>
              <Text style={styles.actionSubtitle}>
                Pindahkan aset, kategori, dan riwayat transaksi dari Realbyte Money Manager tanpa duplikasi.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleImportMoneyPlus()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FileUp
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                Impor dari Money+ (.MoneyPlusPack)
              </Text>
              <Text style={styles.actionSubtitle}>
                Pindahkan aset, kategori, dan riwayat transaksi dari cadangan Money+ lengkap dengan rekonsiliasi saldo.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Data Lokal</Text>
        <View style={styles.card}>
          <View style={[styles.infoRow, styles.rowBorder]}>
            <View style={styles.iconBadgeSubtle}>
              <Database
                size={18}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Penyimpanan Offline (nalra.db)</Text>
              <Text style={styles.infoValue}>
                <Text style={styles.tabularCount}>{accounts.length}</Text> aset aktif •{' '}
                <Text style={styles.tabularCount}>{categories.length}</Text> kategori
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.iconBadgeSubtle}>
              <ShieldCheck
                size={18}
                color={theme.semantic.income}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Privasi & Tanpa Iklan</Text>
              <Text style={styles.infoValue}>
                Seluruh catatan keuangan tersimpan 100% di perangkat Anda tanpa server eksternal.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Tentang Aplikasi</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => setIsAboutOpen(true)}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.aboutLogoWrap}>
              <NalraLogo size={40} />
            </View>
            <View style={styles.actionContent}>
              <View style={styles.aboutTitleRow}>
                <Text style={styles.actionTitle}>nalra</Text>
                <View style={styles.versionBadge}>
                  <Text style={styles.versionBadgeText}>v{APP_VERSION}</Text>
                </View>
              </View>
              <Text style={styles.aboutTagline}>
                Nalar di setiap arah uang.
              </Text>
              <Text style={styles.actionSubtitle}>
                Jurnal keuangan pribadi yang tenang, bebas iklan, dan tersimpan aman di perangkat Anda.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleCheckUpdate()}
            disabled={isCheckingUpdate || isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              {isCheckingUpdate ? (
                <ActivityIndicator size="small" color={theme.brand.tint} />
              ) : (
                <DownloadCloud
                  size={20}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              )}
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Cek Pembaruan</Text>
              <Text style={styles.actionSubtitle}>
                {isCheckingUpdate
                  ? 'Memeriksa versi terbaru di GitHub...'
                  : 'Periksa versi terbaru dan unduh APK langsung di aplikasi.'}
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Hapus Data</Text>
        <View style={styles.card}>
          <Pressable
            onPress={handleResetData}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.dangerRowPressed,
            ]}
          >
            <View style={styles.iconBadgeDanger}>
              <Trash2
                size={20}
                color={theme.semantic.expense}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={[styles.actionTitle, { color: theme.semantic.expense }]}>
                Reset Semua Data
              </Text>
              <Text style={styles.actionSubtitle}>
                Hapus seluruh transaksi dan aset untuk memulai ulang atau menguji ulang impor .mmbak.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={theme.semantic.expense}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.footerVersion}>
          nalra v{APP_VERSION} • Sadar arah setiap rupiah
        </Text>
      </ScrollView>

      <Modal visible={isBusy} transparent animationType="fade">
        <View style={styles.loadingBackdrop}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={theme.brand.tint} />
            <Text style={styles.loadingTitle}>Memproses Data...</Text>
            <Text style={styles.loadingSubtitle}>{busyMessage}</Text>
          </View>
        </View>
      </Modal>

      <ImportResultModal
        visible={isResultOpen}
        summary={importSummary}
        nalraSummary={nalraRestoreSummary}
        importSourceLabel={importSourceLabel}
        onClose={() => {
          setIsResultOpen(false);
          setImportSummary(null);
          setNalraRestoreSummary(null);
          setImportSourceLabel(undefined);
        }}
      />

      <NalraRestoreModal
        visible={isRestoreModalOpen}
        prepared={preparedBackup}
        onSelectMode={handleSelectRestoreMode}
        onClose={() => {
          setIsRestoreModalOpen(false);
          setPreparedBackup(null);
        }}
      />

      <ReminderTimeModal
        visible={isReminderModalOpen}
        hour={dailyReminder.hour}
        minute={dailyReminder.minute}
        onSave={handleSaveReminderTime}
        onClose={() => setIsReminderModalOpen(false)}
      />

      <UpdateModal
        visible={isUpdateModalOpen}
        release={availableRelease}
        onDismissLater={(version) => {
          void setDismissedUpdateVersion(version).catch(() => undefined);
        }}
        onClose={() => setIsUpdateModalOpen(false)}
      />

      <BottomSheetModal
        visible={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        maxHeight="82%"
      >
            <View style={styles.aboutSheetHeader}>
              <View style={styles.aboutSheetBrand}>
                <NalraLogo size={44} />
                <View>
                  <View style={styles.aboutTitleRow}>
                    <Text style={styles.aboutSheetName}>nalra</Text>
                    <View style={styles.versionBadge}>
                      <Text style={styles.versionBadgeText}>
                        Versi {APP_VERSION}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.aboutSheetTagline}>
                    Nalar di setiap arah uang.
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setIsAboutOpen(false)}
                hitSlop={10}
                style={styles.aboutCloseBtn}
              >
                <X
                  size={20}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.aboutScrollContent}
            >
              <View style={styles.aboutBlock}>
                <View style={styles.aboutBlockHeader}>
                  <Compass
                    size={16}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                  <Text style={styles.aboutBlockTitle}>
                    Kenapa Nalra Hadir
                  </Text>
                </View>
                <Text style={styles.aboutBlockBody}>
                  Nalra berasal dari kata Nalar dan Arah. Hadir sebagai ruang tenang untuk berhenti sejenak, bukan sekadar mencatat uang yang sudah habis, melainkan melatih kebiasaan mengarahkan setiap rupiah secara sadar.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>
                  Tenang & Mudah Dipahami
                </Text>
                <Text style={styles.aboutBlockBody}>
                  Dirancang seperti buku catatan jurnal yang rapi dan lapang. Tanpa iklan, tanpa istilah akuntansi yang rumit, dan tetap ringkas saat mencatat kebutuhan sehari-hari.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>
                  Privasi & Kendali Penuh
                </Text>
                <Text style={styles.aboutBlockBody}>
                  Seluruh catatan keuangan, daftar aset, hingga foto nota tersimpan langsung di perangkat Anda tanpa akun wajib maupun server luar, dan bebas dicadangkan kapan saja.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>Makna Simbol Nalra</Text>
                <Text style={styles.aboutBlockBody}>
                  Monogram huruf n dengan jarum kompas yang mengarah ke kanan atas melambangkan langkah keuangan yang jernih, terukur, dan punya tujuan.
                </Text>
              </View>

              <View style={styles.aboutQuoteCard}>
                <Text style={styles.aboutQuoteText}>
                  &ldquo;Nalar di setiap arah uang. Sadar arah setiap rupiah.&rdquo;
                </Text>
              </View>
            </ScrollView>
      </BottomSheetModal>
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
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
    },
    headerBrandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    headerTitle: {
      ...typography.screenTitle,
      color: theme.text.onPrimary,
    },
    headerSubtitle: {
      ...typography.bodyCaption,
      color: 'rgba(248, 245, 238, 0.75)',
      marginTop: 2,
    },
    body: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    scrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing['2xl'],
    },
    sectionTitle: {
      ...typography.sectionHeader,
      color: theme.text.secondary,
      marginBottom: spacing.sm,
      marginTop: spacing.xs,
      paddingHorizontal: 2,
    },
    card: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
      marginBottom: spacing.lg,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    themeBlock: {
      padding: spacing.lg,
    },
    themeHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    themeSegmented: {
      flexDirection: 'row',
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      padding: 4,
    },
    themeSegmentItem: {
      flex: 1,
      paddingVertical: spacing.xs + 3,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    themeSegmentItemActive: {
      backgroundColor: theme.brand.primary,
    },
    themeSegmentText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    themeSegmentTextActive: {
      color: theme.text.onPrimary,
    },
    actionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.lg,
    },
    actionRowPressed: {
      backgroundColor: theme.surface.subtle,
    },
    dangerRowPressed: {
      backgroundColor: theme.semantic.expenseBg,
    },
    iconBadge: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.brand.softBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    iconBadgeDanger: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.semantic.expenseBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    actionContent: {
      flex: 1,
      marginRight: spacing.sm,
    },
    actionTitle: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    actionSubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 3,
      lineHeight: 17,
    },
    infoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.lg,
    },
    iconBadgeSubtle: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    infoContent: {
      flex: 1,
    },
    infoLabel: {
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    infoValue: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 2,
      lineHeight: 17,
    },
    tabularCount: {
      fontVariant: ['tabular-nums'],
      fontWeight: '600',
    },
    aboutLogoWrap: {
      marginRight: spacing.md,
    },
    aboutTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
    },
    versionBadge: {
      backgroundColor: theme.brand.softBg,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    versionBadgeText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.tint,
    },
    aboutTagline: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.brand.accent,
      marginTop: 2,
    },
    footerVersion: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      textAlign: 'center',
      marginTop: spacing.xs,
      marginBottom: spacing.lg,
    },
    aboutSheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.lg,
      gap: spacing.sm,
    },
    aboutSheetBrand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      flex: 1,
    },
    aboutSheetName: {
      ...typography.screenTitle,
      fontSize: 20,
      color: theme.text.primary,
      letterSpacing: 0.4,
    },
    aboutSheetTagline: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.brand.accent,
      marginTop: 2,
    },
    aboutCloseBtn: {
      padding: 4,
    },
    aboutScrollContent: {
      gap: spacing.md,
      paddingBottom: spacing.md,
    },
    aboutBlock: {
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.md + 2,
    },
    aboutBlockHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      marginBottom: 4,
    },
    aboutBlockTitle: {
      ...typography.bodyTitle,
      fontSize: 14,
      fontWeight: '700',
      color: theme.brand.tint,
      marginBottom: 4,
    },
    aboutBlockBody: {
      ...typography.bodyCaption,
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.primary,
    },
    aboutQuoteCard: {
      backgroundColor: theme.brand.softBg,
      borderRadius: radius.input,
      padding: spacing.md,
      alignItems: 'center',
    },
    aboutQuoteText: {
      ...typography.bodyTitle,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
      textAlign: 'center',
    },
    loadingBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(20, 28, 25, 0.6)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    loadingCard: {
      width: '100%',
      maxWidth: 320,
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      padding: spacing.xl,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    loadingTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    loadingSubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    reminderBlock: {
      padding: spacing.lg,
      gap: spacing.sm + 2,
    },
    reminderTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    reminderTimeBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: 10,
      paddingHorizontal: spacing.md,
      borderRadius: radius.input,
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    reminderTimeLabel: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '500',
      color: theme.text.secondary,
      flex: 1,
    },
    reminderTimeValue: {
      ...typography.bodyTitle,
      fontSize: 14,
      fontWeight: '700',
      color: theme.brand.tint,
      fontVariant: ['tabular-nums'],
    },
  });
